from datetime import datetime
from pydantic import BaseModel, Field


class SnapshotUploadResponse(BaseModel):
    id: int
    error_record_id: int
    image_path: str
    captured_at: datetime
    file_size_kb: int | None


class VideoUploadResponse(BaseModel):
    id: int
    error_record_id: int
    video_path: str
    start_offset: float
    end_offset: float
    file_size_mb: float | None
    created_at: datetime


class EvidenceOut(BaseModel):
    id: int
    type: str
    path: str
    error_record_id: int
