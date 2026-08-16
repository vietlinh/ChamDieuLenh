import os
from datetime import datetime
from pathlib import Path

from fastapi import UploadFile
from sqlalchemy.orm import Session

from app.config import settings
from app.core.exceptions import not_found
from app.models.evidence import ErrorRecord, SnapshotEvidence, VideoEvidence


def save_snapshot(db: Session, error_record_id: int, file: UploadFile, session_id: int) -> SnapshotEvidence:
    error = db.query(ErrorRecord).filter(ErrorRecord.id == error_record_id).first()
    if not error:
        raise not_found("ErrorRecord")

    dest_dir = Path(settings.DATA_DIR) / "snapshots" / str(session_id)
    dest_dir.mkdir(parents=True, exist_ok=True)
    ext = Path(file.filename or "").suffix.lower() or ".jpg"
    filename = f"{error_record_id}_{datetime.utcnow().strftime('%Y%m%d%H%M%S')}{ext}"
    dest_path = dest_dir / filename

    content = file.file.read()
    dest_path.write_bytes(content)
    size_kb = len(content) // 1024

    relative_path = str(dest_path.relative_to(Path(settings.DATA_DIR)))

    # Mỗi lỗi chỉ có một ảnh (unique error_record_id): chụp lại sẽ thay thế ảnh cũ.
    # Ảnh được đóng băng ngay lúc người chấm bấm phím đánh dấu mốc lỗi.
    evidence = (
        db.query(SnapshotEvidence).filter(SnapshotEvidence.error_record_id == error_record_id).first()
    )
    if evidence:
        old_path = Path(settings.DATA_DIR) / evidence.image_path
        if old_path.is_file() and old_path != dest_path:
            old_path.unlink(missing_ok=True)
        evidence.image_path = relative_path
        evidence.file_size_kb = size_kb
        evidence.captured_at = datetime.utcnow()
    else:
        evidence = SnapshotEvidence(
            error_record_id=error_record_id,
            image_path=relative_path,
            file_size_kb=size_kb,
        )
        db.add(evidence)
    db.commit()
    db.refresh(evidence)
    return evidence


def save_snapshot_secondary(db: Session, error_record_id: int, file: UploadFile, session_id: int) -> dict:
    """Ảnh minh chứng từ camera thứ hai (song song với camera chính).

    Không có bảng riêng: chỉ lưu file cạnh ảnh chính, đặt tên cố định theo
    error_record_id nên lần chụp lại sẽ tự ghi đè — không cần đổi schema DB.
    """
    error = db.query(ErrorRecord).filter(ErrorRecord.id == error_record_id).first()
    if not error:
        raise not_found("ErrorRecord")

    dest_dir = Path(settings.DATA_DIR) / "snapshots" / str(session_id)
    dest_dir.mkdir(parents=True, exist_ok=True)
    ext = Path(file.filename or "").suffix.lower() or ".jpg"
    dest_path = dest_dir / f"{error_record_id}_secondary{ext}"

    content = file.file.read()
    dest_path.write_bytes(content)

    relative_path = str(dest_path.relative_to(Path(settings.DATA_DIR)))
    return {
        "error_record_id": error_record_id,
        "image_path": relative_path,
        "file_size_kb": len(content) // 1024,
    }


def get_snapshot_secondary_file(session_id: int, error_record_id: int) -> Path:
    dest_dir = Path(settings.DATA_DIR) / "snapshots" / str(session_id)
    matches = sorted(dest_dir.glob(f"{error_record_id}_secondary.*"))
    if not matches:
        raise not_found("Secondary snapshot file")
    return matches[0]


def save_video(
    db: Session,
    error_record_id: int,
    file: UploadFile,
    session_id: int,
    start_offset: float,
    end_offset: float,
) -> VideoEvidence:
    error = db.query(ErrorRecord).filter(ErrorRecord.id == error_record_id).first()
    if not error:
        raise not_found("ErrorRecord")

    dest_dir = Path(settings.DATA_DIR) / "videos" / str(session_id)
    dest_dir.mkdir(parents=True, exist_ok=True)
    ext = Path(file.filename or "").suffix.lower() or ".mp4"
    filename = f"{error_record_id}_{datetime.utcnow().strftime('%Y%m%d%H%M%S')}{ext}"
    dest_path = dest_dir / filename

    content = file.file.read()
    dest_path.write_bytes(content)
    size_mb = round(len(content) / (1024 * 1024), 2)

    relative_path = str(dest_path.relative_to(Path(settings.DATA_DIR)))

    evidence = VideoEvidence(
        error_record_id=error_record_id,
        video_path=relative_path,
        start_offset=start_offset,
        end_offset=end_offset,
        file_size_mb=size_mb,
    )
    db.add(evidence)
    db.commit()
    db.refresh(evidence)
    return evidence


def get_snapshot_file(db: Session, snapshot_id: int) -> Path:
    snapshot = db.query(SnapshotEvidence).filter(SnapshotEvidence.id == snapshot_id).first()
    if not snapshot:
        raise not_found("SnapshotEvidence")
    path = Path(settings.DATA_DIR) / snapshot.image_path
    if not path.is_file():
        raise not_found("Snapshot file")
    return path


def get_video_file(db: Session, video_id: int) -> Path:
    video = db.query(VideoEvidence).filter(VideoEvidence.id == video_id).first()
    if not video:
        raise not_found("VideoEvidence")
    path = Path(settings.DATA_DIR) / video.video_path
    if not path.is_file():
        raise not_found("Video file")
    return path


def get_evidence_path(db: Session, evidence_id: int) -> dict:
    snapshot = db.query(SnapshotEvidence).filter(SnapshotEvidence.id == evidence_id).first()
    if snapshot:
        return {
            "id": snapshot.id,
            "type": "snapshot",
            "path": str(Path(settings.DATA_DIR) / snapshot.image_path),
            "error_record_id": snapshot.error_record_id,
        }

    video = db.query(VideoEvidence).filter(VideoEvidence.id == evidence_id).first()
    if video:
        return {
            "id": video.id,
            "type": "video",
            "path": str(Path(settings.DATA_DIR) / video.video_path),
            "error_record_id": video.error_record_id,
            "start_offset": video.start_offset,
            "end_offset": video.end_offset,
        }

    raise not_found("Evidence")
