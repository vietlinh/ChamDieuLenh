from pathlib import Path
from uuid import uuid4

from fastapi import UploadFile
from sqlalchemy.orm import Session

from app.config import settings
from app.core.exceptions import bad_request, not_found
from app.models.config import AudioTrack
from app.schemas.audio import AudioTrackOut

ALLOWED_EXTENSIONS = {".mp3", ".wav", ".ogg", ".m4a", ".webm"}


def list_tracks(db: Session) -> list[AudioTrackOut]:
    tracks = db.query(AudioTrack).order_by(AudioTrack.name, AudioTrack.id).all()
    return [AudioTrackOut.model_validate(t) for t in tracks]


def upload_track(
    db: Session,
    name: str,
    note: str,
    duration_seconds: float,
    file: UploadFile,
) -> AudioTrackOut:
    name = name.strip()
    if not name:
        raise bad_request("Track name is required")
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise bad_request(f"Unsupported audio format '{ext}'. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}")

    content = file.file.read()
    if not content:
        raise bad_request("Empty audio file")

    dest_dir = Path(settings.DATA_DIR) / "audio"
    dest_dir.mkdir(parents=True, exist_ok=True)
    # Tên file lưu trữ dùng uuid để nhiều bản nhạc trùng tên không ghi đè nhau.
    dest_path = dest_dir / f"{uuid4().hex}{ext}"
    dest_path.write_bytes(content)

    track = AudioTrack(
        name=name,
        note=note.strip() or None,
        file_path=str(dest_path.relative_to(Path(settings.DATA_DIR))),
        duration_seconds=duration_seconds,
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
    track = db.query(AudioTrack).filter(AudioTrack.id == track_id).first()
    if not track:
        raise not_found("AudioTrack")
    path = Path(settings.DATA_DIR) / track.file_path
    if not path.is_file():
        raise not_found("Audio file")
    return path
