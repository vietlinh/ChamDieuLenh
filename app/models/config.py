from datetime import datetime
from sqlalchemy import BigInteger, Boolean, DateTime, Enum, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class AudioTrack(Base):
    __tablename__ = "audio_tracks"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    track_type: Mapped[str] = mapped_column(String(50), nullable=False, unique=True)
    march_type: Mapped[str] = mapped_column(Enum("march", "attention"), nullable=False)
    phase: Mapped[str] = mapped_column(Enum("local", "global"), nullable=False)
    practice_mode: Mapped[str] = mapped_column(Enum("exam", "practice"), nullable=False)
    file_path: Mapped[str] = mapped_column(String(255), nullable=False)
    duration_seconds: Mapped[float] = mapped_column(Float, nullable=False)
    content_key: Mapped[str] = mapped_column(String(100), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class LogEntry(Base):
    __tablename__ = "log_entries"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    level: Mapped[str] = mapped_column(
        Enum("DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"), nullable=False
    )
    source: Mapped[str] = mapped_column(String(100), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    session_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("observation_sessions.id"), nullable=True)
    user_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("user_accounts.id"), nullable=True)
    runtime_mode: Mapped[str] = mapped_column(Enum("dev", "release"), nullable=False, default="dev")
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=datetime.utcnow)

    session: Mapped["ObservationSession"] = relationship("ObservationSession", back_populates="log_entries")
    user: Mapped["UserAccount"] = relationship("UserAccount")


class SearchHistory(Base):
    __tablename__ = "search_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("user_accounts.id"), nullable=False)
    keyword: Mapped[str] = mapped_column(String(200), nullable=False)
    screen_context: Mapped[str] = mapped_column(String(50), nullable=False)
    used_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=datetime.utcnow)

    user: Mapped["UserAccount"] = relationship("UserAccount", back_populates="search_history")


class UserFeedback(Base):
    __tablename__ = "user_feedbacks"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("user_accounts.id"), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    rating: Mapped[int | None] = mapped_column(Integer, nullable=True)
    software_version: Mapped[str] = mapped_column(String(20), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=datetime.utcnow)

    user: Mapped["UserAccount"] = relationship("UserAccount", back_populates="feedbacks")


from app.models.session import ObservationSession  # noqa: E402
from app.models.user import UserAccount  # noqa: E402
