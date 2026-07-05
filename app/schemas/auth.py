from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field


class PersonCreate(BaseModel):
    full_name: str = Field(..., max_length=100)
    gender: Literal["male", "female", "other"]
    age: int | None = Field(None, ge=1, le=120)
    rank: str | None = Field(None, max_length=50)
    insignia: str | None = Field(None, max_length=50)


class RegisterRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    password: str = Field(..., min_length=6, max_length=100)
    role: Literal["operator", "admin"] = "operator"
    person: PersonCreate


class LoginRequest(BaseModel):
    username: str
    password: str


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=6, max_length=100)


class ResetPasswordRequest(BaseModel):
    username: str
    # Thông tin xác minh nội bộ: họ tên đã đăng ký của chủ tài khoản (UC-09.1).
    full_name: str = Field(..., min_length=1, max_length=100)
    new_password: str = Field(..., min_length=6, max_length=100)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    role: str
    username: str


class UserOut(BaseModel):
    id: int
    username: str
    role: str
    is_active: bool
    created_at: datetime
    full_name: str
    gender: str

    class Config:
        from_attributes = True
