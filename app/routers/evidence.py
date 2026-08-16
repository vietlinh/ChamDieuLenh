import mimetypes

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.database import get_db
from app.models.user import UserAccount
from app.services import evidence_service

router = APIRouter(prefix="/api/evidence", tags=["evidence"])


@router.post("/snapshot", status_code=status.HTTP_201_CREATED)
def upload_snapshot(
    error_record_id: int = Form(...),
    session_id: int = Form(...),
    file: UploadFile = File(...),
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    evidence = evidence_service.save_snapshot(db, error_record_id, file, session_id)
    return {
        "id": evidence.id,
        "error_record_id": evidence.error_record_id,
        "image_path": evidence.image_path,
        "captured_at": evidence.captured_at,
        "file_size_kb": evidence.file_size_kb,
    }


@router.post("/snapshot/secondary", status_code=status.HTTP_201_CREATED)
def upload_snapshot_secondary(
    error_record_id: int = Form(...),
    session_id: int = Form(...),
    file: UploadFile = File(...),
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Ảnh minh chứng từ camera thứ hai — lưu file, không tạo bản ghi DB riêng."""
    return evidence_service.save_snapshot_secondary(db, error_record_id, file, session_id)


@router.get("/snapshot/secondary/file")
def get_snapshot_secondary_file(
    error_record_id: int = Query(...),
    session_id: int = Query(...),
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    path = evidence_service.get_snapshot_secondary_file(session_id, error_record_id)
    media_type = mimetypes.guess_type(path.name)[0] or "image/jpeg"
    return FileResponse(path, media_type=media_type)


@router.post("/video", status_code=status.HTTP_201_CREATED)
def upload_video(
    error_record_id: int = Form(...),
    session_id: int = Form(...),
    start_offset: float = Form(...),
    end_offset: float = Form(...),
    file: UploadFile = File(...),
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    evidence = evidence_service.save_video(db, error_record_id, file, session_id, start_offset, end_offset)
    return {
        "id": evidence.id,
        "error_record_id": evidence.error_record_id,
        "video_path": evidence.video_path,
        "start_offset": evidence.start_offset,
        "end_offset": evidence.end_offset,
        "file_size_mb": float(evidence.file_size_mb) if evidence.file_size_mb else None,
        "created_at": evidence.created_at,
    }


@router.get("/snapshot/{snapshot_id}/file")
def get_snapshot_file(
    snapshot_id: int,
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    path = evidence_service.get_snapshot_file(db, snapshot_id)
    media_type = mimetypes.guess_type(path.name)[0] or "image/jpeg"
    return FileResponse(path, media_type=media_type)


@router.get("/video/{video_id}/file")
def get_video_file(
    video_id: int,
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    path = evidence_service.get_video_file(db, video_id)
    media_type = mimetypes.guess_type(path.name)[0] or "video/mp4"
    return FileResponse(path, media_type=media_type)


@router.get("/{evidence_id}")
def get_evidence(
    evidence_id: int,
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return evidence_service.get_evidence_path(db, evidence_id)
