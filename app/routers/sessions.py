import mimetypes

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.database import get_db
from app.models.user import UserAccount
from app.schemas.session import (
    ErrorRecordCreate,
    ErrorRecordResultOut,
    SessionCreate,
    SessionOut,
    SessionResultOut,
    SessionReviewIn,
    SessionVideoOut,
)
from app.services import session_service

router = APIRouter(prefix="/api/sessions", tags=["sessions"])


@router.post("", response_model=SessionOut, status_code=status.HTTP_201_CREATED)
def create_session(
    payload: SessionCreate,
    current_user: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return session_service.create_session(db, payload, current_user)


@router.get("", response_model=list[SessionOut])
def list_sessions(
    status_filter: str | None = Query(None, alias="status"),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return session_service.list_sessions(db, status_filter, skip, limit)


@router.get("/{session_id}/result", response_model=SessionResultOut)
def get_session_result(
    session_id: int,
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return session_service.get_session_result(db, session_id)


@router.delete("/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_session(
    session_id: int,
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session_service.delete_session(db, session_id)


@router.post("/{session_id}/complete", response_model=SessionOut)
def complete_session(
    session_id: int,
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return session_service.complete_session(db, session_id)


@router.post("/{session_id}/review", response_model=SessionResultOut)
def review_session(
    session_id: int,
    payload: SessionReviewIn,
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Chốt các mốc lỗi đã đánh dấu: gán tiêu chí barem, trừ điểm, kết thúc phiên."""
    return session_service.review_session(db, session_id, payload)


@router.post("/{session_id}/abort", response_model=SessionOut)
def abort_session(
    session_id: int,
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return session_service.abort_session(db, session_id)


@router.post("/{session_id}/video", response_model=SessionVideoOut, status_code=status.HTTP_201_CREATED)
def upload_session_video(
    session_id: int,
    duration_seconds: float = Form(0),
    file: UploadFile = File(...),
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return session_service.save_session_video(db, session_id, duration_seconds, file)


@router.post("/{session_id}/video/secondary", status_code=status.HTTP_201_CREATED)
def upload_session_video_secondary(
    session_id: int,
    duration_seconds: float = Form(0),
    file: UploadFile = File(...),
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Video toàn phiên từ camera thứ hai — lưu file, không tạo bản ghi DB riêng."""
    return session_service.save_session_video_secondary(db, session_id, duration_seconds, file)


@router.get("/{session_id}/video/secondary/file")
def get_session_video_secondary_file(
    session_id: int,
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    path = session_service.get_session_video_secondary_file(session_id)
    media_type = mimetypes.guess_type(path.name)[0] or "video/webm"
    return FileResponse(path, media_type=media_type)


@router.get("/{session_id}/video/file")
def get_session_video_file(
    session_id: int,
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    path = session_service.get_session_video_file(db, session_id)
    media_type = mimetypes.guess_type(path.name)[0] or "video/webm"
    return FileResponse(path, media_type=media_type)


@router.post("/{session_id}/errors", response_model=ErrorRecordResultOut, status_code=status.HTTP_201_CREATED)
def add_error(
    session_id: int,
    payload: ErrorRecordCreate,
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return session_service.add_error_record(db, session_id, payload)


@router.post("/{session_id}/errors/{error_record_id}/confirm", response_model=ErrorRecordResultOut)
def confirm_error(
    session_id: int,
    error_record_id: int,
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return session_service.confirm_error_record(db, session_id, error_record_id)


@router.post("/{session_id}/errors/{error_record_id}/dismiss", response_model=ErrorRecordResultOut)
def dismiss_error(
    session_id: int,
    error_record_id: int,
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return session_service.dismiss_error_record(db, session_id, error_record_id)
