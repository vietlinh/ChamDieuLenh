from datetime import datetime
from sqlalchemy import DateTime, Enum, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class ObservationSession(Base):
    __tablename__ = "observation_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    candidate_id: Mapped[int] = mapped_column(Integer, ForeignKey("candidates.id"), nullable=False)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("user_accounts.id"), nullable=False)
    practice_mode: Mapped[str] = mapped_column(Enum("exam", "practice"), nullable=False)
    march_type: Mapped[str] = mapped_column(String(50), ForeignKey("march_types.code"), nullable=False)
    strictness: Mapped[str] = mapped_column(Enum("easy", "normal", "strict"), nullable=False)
    status: Mapped[str] = mapped_column(
        Enum("running", "passed", "failed", "aborted"), nullable=False, default="running"
    )
    started_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=datetime.utcnow)
    ended_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    candidate: Mapped["Candidate"] = relationship("Candidate", back_populates="sessions")
    user: Mapped["UserAccount"] = relationship("UserAccount", back_populates="sessions")
    score: Mapped["Score"] = relationship("Score", back_populates="session", uselist=False, cascade="all, delete-orphan")
    video: Mapped["SessionVideo"] = relationship("SessionVideo", back_populates="session", uselist=False, cascade="all, delete-orphan")
    error_records: Mapped[list["ErrorRecord"]] = relationship("ErrorRecord", back_populates="session", cascade="all, delete-orphan")
    deduction_logs: Mapped[list["ScoreDeductionLog"]] = relationship("ScoreDeductionLog", back_populates="session", cascade="all, delete-orphan")
    log_entries: Mapped[list["LogEntry"]] = relationship("LogEntry", back_populates="session", cascade="all, delete-orphan")


from app.models.candidate import Candidate  # noqa: E402
from app.models.user import UserAccount  # noqa: E402
from app.models.score import Score, ScoreDeductionLog  # noqa: E402
from app.models.evidence import ErrorRecord, SessionVideo  # noqa: E402
from app.models.config import LogEntry  # noqa: E402
