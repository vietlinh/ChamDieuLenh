from datetime import datetime
from sqlalchemy import Boolean, DateTime, Enum, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Person(Base):
    __tablename__ = "persons"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    full_name: Mapped[str] = mapped_column(String(100), nullable=False)
    gender: Mapped[str] = mapped_column(Enum("male", "female", "other"), nullable=False)
    age: Mapped[int | None] = mapped_column(Integer, nullable=True)
    rank: Mapped[str | None] = mapped_column(String(50), nullable=True)
    insignia: Mapped[str | None] = mapped_column(String(50), nullable=True)
    avatar_path: Mapped[str | None] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    user_account: Mapped["UserAccount"] = relationship("UserAccount", back_populates="person", uselist=False)
    candidate: Mapped["Candidate"] = relationship("Candidate", back_populates="person", uselist=False)


class UserAccount(Base):
    __tablename__ = "user_accounts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    person_id: Mapped[int] = mapped_column(Integer, ForeignKey("persons.id"), nullable=False)
    username: Mapped[str] = mapped_column(String(50), nullable=False, unique=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(Enum("operator", "admin"), nullable=False, default="operator")
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=datetime.utcnow)

    person: Mapped["Person"] = relationship("Person", back_populates="user_account")
    token_blacklist: Mapped[list["TokenBlacklist"]] = relationship("TokenBlacklist", back_populates="user")
    sessions: Mapped[list["ObservationSession"]] = relationship("ObservationSession", back_populates="user")
    search_history: Mapped[list["SearchHistory"]] = relationship("SearchHistory", back_populates="user")
    feedbacks: Mapped[list["UserFeedback"]] = relationship("UserFeedback", back_populates="user")


class TokenBlacklist(Base):
    __tablename__ = "token_blacklist"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    token_jti: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("user_accounts.id"), nullable=False)
    revoked_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=datetime.utcnow)
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)

    user: Mapped["UserAccount"] = relationship("UserAccount", back_populates="token_blacklist")


# avoid circular import
from app.models.candidate import Candidate  # noqa: E402
from app.models.session import ObservationSession  # noqa: E402
from app.models.config import SearchHistory, UserFeedback  # noqa: E402
