from sqlalchemy.orm import Session

from app.config import settings
from app.models.config import LogEntry


def record_log(
    db: Session,
    level: str,
    source: str,
    message: str,
    session_id: int | None = None,
    user_id: int | None = None,
) -> None:
    """Ghi 1 dòng log vận hành. Chỉ add vào transaction hiện tại; caller chịu
    trách nhiệm commit để giữ tính nguyên tử cùng các thay đổi liên quan."""
    entry = LogEntry(
        level=level,
        source=source,
        message=message,
        session_id=session_id,
        user_id=user_id,
        runtime_mode=settings.RUNTIME_MODE,
    )
    db.add(entry)
