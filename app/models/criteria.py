from datetime import datetime
from sqlalchemy import Boolean, DateTime, Enum, Integer, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Criteria(Base):
    __tablename__ = "criteria"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    action: Mapped[str] = mapped_column(String(100), nullable=False)
    weight: Mapped[float] = mapped_column(Numeric(5, 2), nullable=False)
    phase: Mapped[str] = mapped_column(Enum("local", "global"), nullable=False)
    category: Mapped[str] = mapped_column(String(50), nullable=False)
    march_type: Mapped[str] = mapped_column(Enum("march", "attention", "both"), nullable=False, default="both")
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    error_records: Mapped[list["ErrorRecord"]] = relationship("ErrorRecord", back_populates="criterion")


from app.models.evidence import ErrorRecord  # noqa: E402
