from datetime import datetime
from sqlalchemy import DateTime, Enum, ForeignKey, Integer, SmallInteger, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Candidate(Base):
    __tablename__ = "candidates"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    person_id: Mapped[int] = mapped_column(Integer, ForeignKey("persons.id"), nullable=False)
    candidate_code: Mapped[str] = mapped_column(String(30), nullable=False, unique=True)
    unit: Mapped[str] = mapped_column(String(100), nullable=False)
    candidate_type: Mapped[str] = mapped_column(Enum("soldier", "officer"), nullable=False)
    status: Mapped[str] = mapped_column(Enum("active", "inactive"), nullable=False, default="active")
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    person: Mapped["Person"] = relationship("Person", back_populates="candidate")
    soldier: Mapped["Soldier"] = relationship("Soldier", back_populates="candidate", uselist=False)
    officer: Mapped["Officer"] = relationship("Officer", back_populates="candidate", uselist=False)
    sessions: Mapped[list["ObservationSession"]] = relationship("ObservationSession", back_populates="candidate")


class Soldier(Base):
    __tablename__ = "soldiers"

    candidate_id: Mapped[int] = mapped_column(Integer, ForeignKey("candidates.id"), primary_key=True)
    service_year: Mapped[int | None] = mapped_column(SmallInteger, nullable=True)

    candidate: Mapped["Candidate"] = relationship("Candidate", back_populates="soldier")


class Officer(Base):
    __tablename__ = "officers"

    candidate_id: Mapped[int] = mapped_column(Integer, ForeignKey("candidates.id"), primary_key=True)
    position_title: Mapped[str | None] = mapped_column(String(100), nullable=True)

    candidate: Mapped["Candidate"] = relationship("Candidate", back_populates="officer")


from app.models.user import Person  # noqa: E402
from app.models.session import ObservationSession  # noqa: E402
