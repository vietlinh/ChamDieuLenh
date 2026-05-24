from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field


class PersonInfo(BaseModel):
    full_name: str = Field(..., max_length=100)
    gender: Literal["male", "female", "other"]
    age: int | None = None
    rank: str | None = None
    insignia: str | None = None


class SoldierExtra(BaseModel):
    service_year: int | None = None


class OfficerExtra(BaseModel):
    position_title: str | None = None


class CandidateCreate(BaseModel):
    candidate_code: str = Field(..., max_length=30)
    unit: str = Field(..., max_length=100)
    candidate_type: Literal["soldier", "officer"]
    person: PersonInfo
    soldier: SoldierExtra | None = None
    officer: OfficerExtra | None = None


class CandidateUpdate(BaseModel):
    unit: str | None = Field(None, max_length=100)
    status: Literal["active", "inactive"] | None = None
    person: PersonInfo | None = None
    soldier: SoldierExtra | None = None
    officer: OfficerExtra | None = None


class CandidateOut(BaseModel):
    id: int
    candidate_code: str
    unit: str
    candidate_type: str
    status: str
    created_at: datetime
    full_name: str
    gender: str
    age: int | None
    rank: str | None
    service_year: int | None = None
    position_title: str | None = None

    class Config:
        from_attributes = True


class ImportPreviewRow(BaseModel):
    row: int
    candidate_code: str
    full_name: str
    unit: str
    candidate_type: str
    rank: str | None = None
    gender: str
    error: str | None = None


class ImportPreviewResponse(BaseModel):
    total: int
    valid: int
    errors: int
    rows: list[ImportPreviewRow]


class ImportConfirmRequest(BaseModel):
    rows: list[ImportPreviewRow]


class CandidateListResponse(BaseModel):
    total: int
    items: list[CandidateOut]
