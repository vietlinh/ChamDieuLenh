from datetime import datetime
from pydantic import BaseModel, Field


class SearchHistoryOut(BaseModel):
    id: int
    keyword: str
    screen_context: str
    used_at: datetime

    class Config:
        from_attributes = True


class SearchHistoryCreate(BaseModel):
    keyword: str = Field(..., min_length=1, max_length=200)
    screen_context: str = Field(..., min_length=1, max_length=50)


class FeedbackCreate(BaseModel):
    content: str = Field(..., min_length=1)
    rating: int | None = Field(None, ge=1, le=5)


class FeedbackOut(BaseModel):
    id: int
    user_id: int
    content: str
    rating: int | None
    software_version: str
    created_at: datetime
    username: str | None = None

    class Config:
        from_attributes = True


class LogEntryOut(BaseModel):
    id: int
    level: str
    source: str
    message: str
    session_id: int | None
    user_id: int | None
    runtime_mode: str
    created_at: datetime
    username: str | None = None

    class Config:
        from_attributes = True
