from io import BytesIO

from openpyxl import Workbook
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import bad_request, not_found
from app.models.candidate import Candidate
from app.models.config import LogEntry, SearchHistory, UserFeedback
from app.models.criteria import Criteria
from app.models.session import ObservationSession
from app.models.user import UserAccount
from app.schemas.misc import (
    FeedbackCreate,
    FeedbackOut,
    LogEntryOut,
    SearchHistoryCreate,
    SearchHistoryOut,
)

SOFTWARE_VERSION = "1.0.0"

MAX_HISTORY_PER_SCREEN = 20


# ---------- Search history (UC-18) ----------

def list_search_history(db: Session, user: UserAccount, screen_context: str | None) -> list[SearchHistoryOut]:
    q = db.query(SearchHistory).filter(SearchHistory.user_id == user.id)
    if screen_context:
        q = q.filter(SearchHistory.screen_context == screen_context)
    items = q.order_by(SearchHistory.used_at.desc()).limit(MAX_HISTORY_PER_SCREEN).all()
    return [SearchHistoryOut.model_validate(i) for i in items]


def save_search_keyword(db: Session, user: UserAccount, payload: SearchHistoryCreate) -> SearchHistoryOut:
    keyword = payload.keyword.strip()
    if not keyword:
        raise bad_request("Keyword is empty")
    # Từ khóa trùng trong cùng màn hình chỉ cập nhật thời điểm dùng lại.
    existing = (
        db.query(SearchHistory)
        .filter(
            SearchHistory.user_id == user.id,
            SearchHistory.screen_context == payload.screen_context,
            SearchHistory.keyword == keyword,
        )
        .first()
    )
    from datetime import datetime

    if existing:
        existing.used_at = datetime.utcnow()
        db.commit()
        db.refresh(existing)
        return SearchHistoryOut.model_validate(existing)

    entry = SearchHistory(user_id=user.id, keyword=keyword, screen_context=payload.screen_context)
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return SearchHistoryOut.model_validate(entry)


def delete_search_keyword(db: Session, user: UserAccount, history_id: int) -> None:
    entry = (
        db.query(SearchHistory)
        .filter(SearchHistory.id == history_id, SearchHistory.user_id == user.id)
        .first()
    )
    if not entry:
        raise not_found("SearchHistory")
    db.delete(entry)
    db.commit()


def clear_search_history(db: Session, user: UserAccount, screen_context: str | None) -> None:
    q = db.query(SearchHistory).filter(SearchHistory.user_id == user.id)
    if screen_context:
        q = q.filter(SearchHistory.screen_context == screen_context)
    q.delete()
    db.commit()


# ---------- Feedback (UC-24) ----------

def submit_feedback(db: Session, user: UserAccount, payload: FeedbackCreate) -> FeedbackOut:
    feedback = UserFeedback(
        user_id=user.id,
        content=payload.content.strip(),
        rating=payload.rating,
        software_version=SOFTWARE_VERSION,
    )
    db.add(feedback)
    db.commit()
    db.refresh(feedback)
    return _feedback_out(feedback)


def list_feedbacks(db: Session, skip: int, limit: int) -> list[FeedbackOut]:
    items = (
        db.query(UserFeedback)
        .options(joinedload(UserFeedback.user))
        .order_by(UserFeedback.created_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    return [_feedback_out(f) for f in items]


def _feedback_out(f: UserFeedback) -> FeedbackOut:
    return FeedbackOut(
        id=f.id,
        user_id=f.user_id,
        content=f.content,
        rating=f.rating,
        software_version=f.software_version,
        created_at=f.created_at,
        username=f.user.username if f.user else None,
    )


# ---------- Logs (UC-23) ----------

def list_logs(db: Session, level: str | None, source: str | None, skip: int, limit: int) -> list[LogEntryOut]:
    q = db.query(LogEntry).options(joinedload(LogEntry.user))
    if level and level != "all":
        q = q.filter(LogEntry.level == level)
    if source:
        q = q.filter(LogEntry.source.ilike(f"%{source}%"))
    items = q.order_by(LogEntry.created_at.desc()).offset(skip).limit(limit).all()
    return [
        LogEntryOut(
            id=i.id,
            level=i.level,
            source=i.source,
            message=i.message,
            session_id=i.session_id,
            user_id=i.user_id,
            runtime_mode=i.runtime_mode,
            created_at=i.created_at,
            username=i.user.username if i.user else None,
        )
        for i in items
    ]


# ---------- Export (UC-21) ----------

EXPORT_SCOPES = ("candidates", "sessions", "criteria", "logs")


def export_excel(db: Session, scope: str) -> tuple[BytesIO, str]:
    if scope not in EXPORT_SCOPES:
        raise bad_request(f"scope must be one of: {', '.join(EXPORT_SCOPES)}")

    wb = Workbook()
    ws = wb.active

    if scope == "candidates":
        ws.title = "Thí sinh"
        ws.append(["ID", "Mã thí sinh", "Họ tên", "Đơn vị", "Loại", "Giới tính", "Trạng thái"])
        for c in db.query(Candidate).options(joinedload(Candidate.person)).all():
            ws.append([
                c.id,
                c.candidate_code,
                c.person.full_name if c.person else "",
                c.unit,
                c.candidate_type,
                c.person.gender if c.person else "",
                c.status,
            ])
    elif scope == "sessions":
        ws.title = "Kết quả chấm"
        ws.append(["ID", "Thí sinh", "Mã", "Chế độ", "Động tác", "Khắt khe", "Trạng thái", "Điểm", "Bắt đầu", "Kết thúc"])
        sessions = (
            db.query(ObservationSession)
            .options(
                joinedload(ObservationSession.candidate).joinedload(Candidate.person),
                joinedload(ObservationSession.score),
            )
            .order_by(ObservationSession.started_at.desc())
            .all()
        )
        for s in sessions:
            ws.append([
                s.id,
                s.candidate.person.full_name if s.candidate and s.candidate.person else "",
                s.candidate.candidate_code if s.candidate else "",
                s.practice_mode,
                s.march_type,
                s.strictness,
                s.status,
                float(s.score.value) if s.score else None,
                s.started_at.strftime("%Y-%m-%d %H:%M:%S") if s.started_at else "",
                s.ended_at.strftime("%Y-%m-%d %H:%M:%S") if s.ended_at else "",
            ])
    elif scope == "criteria":
        ws.title = "Barem"
        ws.append(["ID", "Nội dung", "Động tác lỗi", "Điểm trừ", "Nhóm", "Loại động tác", "Kích hoạt"])
        for cr in db.query(Criteria).all():
            ws.append([cr.id, cr.content, cr.action, float(cr.weight), cr.category, cr.march_type or "all", cr.is_active])
    else:  # logs
        ws.title = "Log vận hành"
        ws.append(["ID", "Mức", "Nguồn", "Nội dung", "Phiên", "User", "Chế độ", "Thời điểm"])
        for e in db.query(LogEntry).order_by(LogEntry.created_at.desc()).limit(10000).all():
            ws.append([
                e.id, e.level, e.source, e.message, e.session_id, e.user_id, e.runtime_mode,
                e.created_at.strftime("%Y-%m-%d %H:%M:%S") if e.created_at else "",
            ])

    buf = BytesIO()
    wb.save(buf)
    buf.seek(0)
    from datetime import datetime

    filename = f"chamdieulenh_{scope}_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}.xlsx"
    return buf, filename
