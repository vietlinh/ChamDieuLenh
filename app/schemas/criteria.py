from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field


class CriteriaCreate(BaseModel):
    content: str
    action: str = Field(..., max_length=100)
    weight: float = Field(..., gt=0, le=100)
    phase: Literal["local", "global"]
    category: str = Field(..., max_length=50)
    march_type: Literal["march", "attention", "both"] = "both"
    is_active: bool = True


class CriteriaUpdate(BaseModel):
    content: str | None = None
    action: str | None = Field(None, max_length=100)
    weight: float | None = Field(None, gt=0, le=100)
    phase: Literal["local", "global"] | None = None
    category: str | None = Field(None, max_length=50)
    march_type: Literal["march", "attention", "both"] | None = None
    is_active: bool | None = None


class CriteriaOut(BaseModel):
    id: int
    content: str
    action: str
    weight: float
    phase: str
    category: str
    march_type: str
    is_active: bool
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
