from datetime import datetime
from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Criteria(Base):
    __tablename__ = "criteria"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    action: Mapped[str] = mapped_column(String(100), nullable=False)
    weight: Mapped[float] = mapped_column(Numeric(5, 2), nullable=False)
    category: Mapped[str] = mapped_column(String(50), nullable=False)
    # NULL = tiêu chí áp dụng cho mọi loại động tác (thay cho giá trị 'both' cũ).
    march_type: Mapped[str | None] = mapped_column(String(50), ForeignKey("march_types.code"), nullable=True, default=None)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    error_records: Mapped[list["ErrorRecord"]] = relationship("ErrorRecord", back_populates="criterion")


from app.models.evidence import ErrorRecord  # noqa: E402
