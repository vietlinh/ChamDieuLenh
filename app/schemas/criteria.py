from datetime import datetime
from pydantic import BaseModel, Field


class CriteriaCreate(BaseModel):
    content: str
    action: str = Field(..., max_length=100)
    weight: float = Field(..., gt=0, le=100)
    category: str = Field(..., max_length=50)
    # None = áp dụng cho mọi loại động tác; ngược lại là code trong bảng march_types.
    march_type: str | None = Field(None, max_length=50)
    is_active: bool = True


class CriteriaUpdate(BaseModel):
    content: str | None = None
    action: str | None = Field(None, max_length=100)
    weight: float | None = Field(None, gt=0, le=100)
    category: str | None = Field(None, max_length=50)
    march_type: str | None = Field(None, max_length=50)
    is_active: bool | None = None


class CriteriaOut(BaseModel):
    id: int
    content: str
    action: str
    weight: float
    category: str
    march_type: str | None
    is_active: bool
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
