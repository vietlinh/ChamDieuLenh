from fastapi import APIRouter, Depends, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_admin
from app.database import get_db
from app.models.user import UserAccount
from app.schemas.misc import (
    FeedbackCreate,
    FeedbackOut,
    LogEntryOut,
    SearchHistoryCreate,
    SearchHistoryOut,
)
from app.services import misc_service

search_router = APIRouter(prefix="/api/search", tags=["search"])
feedback_router = APIRouter(prefix="/api/feedback", tags=["feedback"])
logs_router = APIRouter(prefix="/api/logs", tags=["logs"])
export_router = APIRouter(prefix="/api/export", tags=["export"])


# ---------- UC-18: lịch sử tìm kiếm ----------

@search_router.get("/history", response_model=list[SearchHistoryOut])
def list_search_history(
    screen: str | None = Query(None),
    current_user: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return misc_service.list_search_history(db, current_user, screen)


@search_router.post("/history", response_model=SearchHistoryOut, status_code=status.HTTP_201_CREATED)
def save_search_keyword(
    payload: SearchHistoryCreate,
    current_user: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return misc_service.save_search_keyword(db, current_user, payload)


@search_router.delete("/history/{history_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_search_keyword(
    history_id: int,
    current_user: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    misc_service.delete_search_keyword(db, current_user, history_id)


@search_router.delete("/history", status_code=status.HTTP_204_NO_CONTENT)
def clear_search_history(
    screen: str | None = Query(None),
    current_user: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    misc_service.clear_search_history(db, current_user, screen)


# ---------- UC-24: phản hồi người dùng ----------

@feedback_router.post("", response_model=FeedbackOut, status_code=status.HTTP_201_CREATED)
def submit_feedback(
    payload: FeedbackCreate,
    current_user: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return misc_service.submit_feedback(db, current_user, payload)


@feedback_router.get("", response_model=list[FeedbackOut])
def list_feedbacks(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    _: UserAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return misc_service.list_feedbacks(db, skip, limit)


# ---------- UC-23: xem log vận hành (admin) ----------

@logs_router.get("", response_model=list[LogEntryOut])
def list_logs(
    level: str | None = Query(None),
    source: str | None = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    _: UserAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return misc_service.list_logs(db, level, source, skip, limit)


# ---------- UC-21: xuất dữ liệu (admin) ----------

@export_router.get("")
def export_data(
    scope: str = Query(...),
    _: UserAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    buf, filename = misc_service.export_excel(db, scope)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
