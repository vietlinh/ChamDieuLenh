from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field


class SessionCreate(BaseModel):
    candidate_id: int
    practice_mode: Literal["exam", "practice"]
    march_type: Literal["march", "attention"]
    strictness: Literal["easy", "normal", "strict"] = "normal"


class SessionOut(BaseModel):
    id: int
    candidate_id: int
    user_id: int
    practice_mode: str
    march_type: str
    strictness: str
    phase: str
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
    phase: Literal["local", "global"]
    category: str = Field(..., max_length=50)
    detail: str | None = None
    deduction: float = Field(..., ge=0)


class ErrorRecordOut(BaseModel):
    id: int
    session_id: int
    criterion_id: int
    phase: str
    category: str
    detail: str | None
    deduction: float
    detected_at: datetime
    has_snapshot: bool = False
    has_video: bool = False
    snapshot_id: int | None = None
    video_id: int | None = None

    class Config:
        from_attributes = True


class ScoreDeductRequest(BaseModel):
    error_record_id: int
    amount: float = Field(..., gt=0)


class ScoreOut(BaseModel):
    session_id: int
    value: float
    modified_times: int
    is_failed: bool
    updated_at: datetime

    class Config:
        from_attributes = True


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


class SessionResultOut(BaseModel):
    session: SessionOut
    score: ScoreOut | None
    local_errors: list[ErrorRecordOut]
    global_errors: list[ErrorRecordOut]
