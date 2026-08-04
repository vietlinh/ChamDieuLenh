from datetime import datetime
from sqlalchemy import DateTime, Enum, Float, ForeignKey, Integer, Numeric, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class ErrorRecord(Base):
    """Một lỗi trong phiên chấm.

    Người chấm bấm phím đánh dấu ngay lúc quan sát → tạo bản ghi "mốc lỗi" chưa có
    tiêu chí (criterion_id/category NULL, deduction 0, status pending). Sau khi kết
    thúc bài thi, khâu review gán tiêu chí barem vào từng mốc rồi mới trừ điểm.
    """

    __tablename__ = "error_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    session_id: Mapped[int] = mapped_column(Integer, ForeignKey("observation_sessions.id"), nullable=False)
    criterion_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("criteria.id"), nullable=True)
    category: Mapped[str | None] = mapped_column(String(50), nullable=True)
    detail: Mapped[str | None] = mapped_column(Text, nullable=True)
    deduction: Mapped[float] = mapped_column(Numeric(5, 2), nullable=False, default=0)
    status: Mapped[str] = mapped_column(
        Enum("pending", "confirmed", "dismissed"), nullable=False, default="pending"
    )
    detected_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=datetime.utcnow)
    # Giây tính từ lúc bấm nút quay video — dùng để tua đúng khoảnh khắc khi review.
    offset_seconds: Mapped[float | None] = mapped_column(Float, nullable=True)

    session: Mapped["ObservationSession"] = relationship("ObservationSession", back_populates="error_records")
    criterion: Mapped["Criteria"] = relationship("Criteria", back_populates="error_records")
    snapshot_evidence: Mapped["SnapshotEvidence"] = relationship(
        "SnapshotEvidence", back_populates="error_record", uselist=False, cascade="all, delete-orphan"
    )
    video_evidence: Mapped["VideoEvidence"] = relationship(
        "VideoEvidence", back_populates="error_record", uselist=False, cascade="all, delete-orphan"
    )
    deduction_log: Mapped["ScoreDeductionLog"] = relationship(
        "ScoreDeductionLog", back_populates="error_record", uselist=False
    )


class SnapshotEvidence(Base):
    __tablename__ = "snapshot_evidences"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    error_record_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("error_records.id"), nullable=False, unique=True
    )
    image_path: Mapped[str] = mapped_column(String(255), nullable=False)
    captured_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=datetime.utcnow)
    file_size_kb: Mapped[int | None] = mapped_column(Integer, nullable=True)

    error_record: Mapped["ErrorRecord"] = relationship("ErrorRecord", back_populates="snapshot_evidence")


class SessionVideo(Base):
    """Video ghi hình toàn bộ phiên chấm (mỗi phiên tối đa một video)."""

    __tablename__ = "session_videos"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    session_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("observation_sessions.id"), nullable=False, unique=True
    )
    video_path: Mapped[str] = mapped_column(String(255), nullable=False)
    duration_seconds: Mapped[float | None] = mapped_column(Float, nullable=True)
    file_size_mb: Mapped[float | None] = mapped_column(Numeric(8, 2), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=datetime.utcnow)

    session: Mapped["ObservationSession"] = relationship("ObservationSession", back_populates="video")


class VideoEvidence(Base):
    __tablename__ = "video_evidences"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    error_record_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("error_records.id"), nullable=False, unique=True
    )
    video_path: Mapped[str] = mapped_column(String(255), nullable=False)
    start_offset: Mapped[float] = mapped_column(Float, nullable=False)
    end_offset: Mapped[float] = mapped_column(Float, nullable=False)
    file_size_mb: Mapped[float | None] = mapped_column(Numeric(8, 2), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=datetime.utcnow)

    error_record: Mapped["ErrorRecord"] = relationship("ErrorRecord", back_populates="video_evidence")


from app.models.session import ObservationSession  # noqa: E402
from app.models.criteria import Criteria  # noqa: E402
from app.models.score import ScoreDeductionLog  # noqa: E402
