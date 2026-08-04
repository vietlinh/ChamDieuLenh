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
    # NULL = "mốc lỗi": người chấm bấm phím đánh dấu thời điểm, chưa chọn tiêu chí.
    # Tiêu chí sẽ được gán ở khâu review sau khi thí sinh thi xong.
    criterion_id: int | None = None
    detail: str | None = None
    # Giây tính từ lúc bấm nút quay video của phiên.
    offset_seconds: float | None = Field(None, ge=0)
    # True: ghi lỗi và trừ điểm ngay trong một transaction (chỉ khi đã có criterion_id).
    # False: tạo bản ghi pending chờ khâu review.
    auto_confirm: bool = True


class ErrorRecordOut(BaseModel):
    id: int
    session_id: int
    # NULL khi là mốc lỗi chưa gán tiêu chí barem.
    criterion_id: int | None = None
    category: str | None = None
    criterion_action: str | None = None
    detail: str | None
    deduction: float
    status: Literal["pending", "confirmed", "dismissed"]
    detected_at: datetime
    offset_seconds: float | None = None
    has_snapshot: bool = False
    has_video: bool = False
    snapshot_id: int | None = None
    video_id: int | None = None

    class Config:
        from_attributes = True


class SessionReviewItem(BaseModel):
    """Quyết định của người chấm cho một mốc lỗi ở khâu review."""

    error_record_id: int
    # NULL = bỏ qua mốc này (không tính lỗi, không trừ điểm).
    criterion_id: int | None = None
    detail: str | None = None


class SessionReviewIn(BaseModel):
    """Chốt toàn bộ mốc lỗi của phiên trong một transaction rồi (tuỳ chọn) kết thúc phiên.

    Mốc đang pending mà không có trong `items` được coi là bỏ qua.
    """

    items: list[SessionReviewItem] = Field(default_factory=list)
    complete: bool = True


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
