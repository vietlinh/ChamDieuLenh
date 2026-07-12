from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field


class SessionCreate(BaseModel):
    candidate_id: int
    practice_mode: Literal["exam", "practice"]
    # Mã loại động tác lấy từ bảng march_types; service kiểm tra tồn tại + đang kích hoạt.
    march_type: str = Field(..., max_length=50)
    strictness: Literal["easy", "normal", "strict"] = "normal"


class SessionOut(BaseModel):
    id: int
    candidate_id: int
    user_id: int
    practice_mode: str
    march_type: str
    strictness: str
    status: str
    started_at: datetime
    ended_at: datetime | None
    candidate_name: str | None = None
    candidate_code: str | None = None
    score: float | None = None
    is_failed: bool | None = None

    class Config:
        from_attributes = True


class ErrorRecordCreate(BaseModel):
    criterion_id: int
    detail: str | None = None
    # True: ghi lỗi và trừ điểm ngay trong một transaction (người chấm ghi thủ công).
    # False: tạo bản ghi pending chờ người chấm xác nhận (luồng AI phát hiện).
    auto_confirm: bool = True


class ErrorRecordOut(BaseModel):
    id: int
    session_id: int
    criterion_id: int
    category: str
    detail: str | None
    deduction: float
    status: Literal["pending", "confirmed", "dismissed"]
    detected_at: datetime
    has_snapshot: bool = False
    has_video: bool = False
    snapshot_id: int | None = None
    video_id: int | None = None

    class Config:
        from_attributes = True


class ScoreOut(BaseModel):
    session_id: int
    value: float
    modified_times: int
    is_failed: bool
    updated_at: datetime

    class Config:
        from_attributes = True


class ErrorRecordResultOut(BaseModel):
    """Kết quả thao tác trên bản ghi lỗi; score đi kèm khi phiên ở chế độ thi."""

    error: ErrorRecordOut
    score: ScoreOut | None = None


class SnapshotEvidenceOut(BaseModel):
    id: int
    error_record_id: int
    image_path: str
    captured_at: datetime
    file_size_kb: int | None

    class Config:
        from_attributes = True


class VideoEvidenceOut(BaseModel):
    id: int
    error_record_id: int
    video_path: str
    start_offset: float
    end_offset: float
    file_size_mb: float | None
    created_at: datetime

    class Config:
        from_attributes = True


class SessionVideoOut(BaseModel):
    id: int
    session_id: int
    duration_seconds: float | None
    file_size_mb: float | None
    created_at: datetime

    class Config:
        from_attributes = True


class SessionResultOut(BaseModel):
    session: SessionOut
    score: ScoreOut | None
    errors: list[ErrorRecordOut]
    # Video ghi hình toàn bộ phiên (nếu có) — tách riêng khỏi minh chứng theo lỗi.
    video: SessionVideoOut | None = None
