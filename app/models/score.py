from datetime import datetime
from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, Numeric, SmallInteger, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Score(Base):
    __tablename__ = "scores"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    session_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("observation_sessions.id"), nullable=False, unique=True
    )
    value: Mapped[float] = mapped_column(Numeric(5, 2), nullable=False, default=100.00)
    modified_times: Mapped[int] = mapped_column(SmallInteger, nullable=False, default=0)
    is_failed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    session: Mapped["ObservationSession"] = relationship("ObservationSession", back_populates="score")


class ScoreDeductionLog(Base):
    __tablename__ = "score_deduction_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    session_id: Mapped[int] = mapped_column(Integer, ForeignKey("observation_sessions.id"), nullable=False)
    error_record_id: Mapped[int] = mapped_column(Integer, ForeignKey("error_records.id"), nullable=False)
    amount: Mapped[float] = mapped_column(Numeric(5, 2), nullable=False)
    score_before: Mapped[float] = mapped_column(Numeric(5, 2), nullable=False)
    score_after: Mapped[float] = mapped_column(Numeric(5, 2), nullable=False)
    deducted_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=datetime.utcnow)

    session: Mapped["ObservationSession"] = relationship("ObservationSession", back_populates="deduction_logs")
    error_record: Mapped["ErrorRecord"] = relationship("ErrorRecord", back_populates="deduction_log")


from app.models.session import ObservationSession  # noqa: E402
from app.models.evidence import ErrorRecord  # noqa: E402
