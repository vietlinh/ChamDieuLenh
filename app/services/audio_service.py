from pathlib import Path

from fastapi import UploadFile
from sqlalchemy.orm import Session

from app.config import settings
from app.core.exceptions import bad_request, not_found
from app.models.config import AudioTrack
from app.schemas.audio import AudioResolveOut, AudioTrackOut

ALLOWED_EXTENSIONS = {".mp3", ".wav", ".ogg", ".m4a", ".webm"}

# Câu lệnh thoại "Nghiêm. Đi đều bước" dùng chung cho mọi tình huống (BR-09).
COMMAND_TRACK_TYPE = "command"


def _track_type_for(kind: str, march_type: str, phase: str, practice_mode: str) -> str:
    if kind == "command":
        return COMMAND_TRACK_TYPE
    return f"music_{march_type}_{phase}_{practice_mode}"


def list_tracks(db: Session) -> list[AudioTrackOut]:
    tracks = db.query(AudioTrack).order_by(AudioTrack.track_type).all()
    return [AudioTrackOut.model_validate(t) for t in tracks]


def upload_track(
    db: Session,
    kind: str,
    march_type: str,
    phase: str,
    practice_mode: str,
    content_key: str,
    duration_seconds: float,
    file: UploadFile,
) -> AudioTrackOut:
    if kind not in ("command", "music"):
        raise bad_request("kind must be 'command' or 'music'")
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise bad_request(f"Unsupported audio format '{ext}'. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}")

    track_type = _track_type_for(kind, march_type, phase, practice_mode)

    dest_dir = Path(settings.DATA_DIR) / "audio"
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest_path = dest_dir / f"{track_type}{ext}"
    content = file.file.read()
    if not content:
        raise bad_request("Empty audio file")
    dest_path.write_bytes(content)

    relative_path = str(dest_path.relative_to(Path(settings.DATA_DIR)))

    # Mỗi tình huống chỉ ánh xạ một file: upload trùng tình huống sẽ thay thế file cũ.
    track = db.query(AudioTrack).filter(AudioTrack.track_type == track_type).first()
    if track:
        old_path = Path(settings.DATA_DIR) / track.file_path
        if old_path.is_file() and old_path != dest_path:
            old_path.unlink(missing_ok=True)
        track.march_type = march_type
        track.phase = phase
        track.practice_mode = practice_mode
        track.file_path = relative_path
        track.duration_seconds = duration_seconds
        track.content_key = content_key
        track.is_active = True
    else:
        track = AudioTrack(
            track_type=track_type,
            march_type=march_type,
            phase=phase,
            practice_mode=practice_mode,
            file_path=relative_path,
            duration_seconds=duration_seconds,
            content_key=content_key,
            is_active=True,
        )
        db.add(track)

    db.commit()
    db.refresh(track)
    return AudioTrackOut.model_validate(track)


def delete_track(db: Session, track_id: int) -> None:
    track = db.query(AudioTrack).filter(AudioTrack.id == track_id).first()
    if not track:
        raise not_found("AudioTrack")
    path = Path(settings.DATA_DIR) / track.file_path
    if path.is_file():
        path.unlink(missing_ok=True)
    db.delete(track)
    db.commit()


def get_track_file(db: Session, track_id: int) -> Path:
    track = db.query(AudioTrack).filter(AudioTrack.id == track_id, AudioTrack.is_active == True).first()
    if not track:
        raise not_found("AudioTrack")
    path = Path(settings.DATA_DIR) / track.file_path
    if not path.is_file():
        raise not_found("Audio file")
    return path


def resolve_tracks(db: Session, march_type: str, phase: str, practice_mode: str) -> AudioResolveOut:
    """Tìm câu lệnh thoại + file nhạc khớp tình huống chấm hiện tại (BR-09)."""
    command = (
        db.query(AudioTrack)
        .filter(AudioTrack.track_type == COMMAND_TRACK_TYPE, AudioTrack.is_active == True)
        .first()
    )
    music = (
        db.query(AudioTrack)
        .filter(
            AudioTrack.track_type != COMMAND_TRACK_TYPE,
            AudioTrack.march_type == march_type,
            AudioTrack.phase == phase,
            AudioTrack.practice_mode == practice_mode,
            AudioTrack.is_active == True,
        )
        .first()
    )
    return AudioResolveOut(
        command=AudioTrackOut.model_validate(command) if command else None,
        music=AudioTrackOut.model_validate(music) if music else None,
    )
