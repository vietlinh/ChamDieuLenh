from pydantic import BaseModel, Field


class MarchTypeCreate(BaseModel):
    code: str = Field(..., max_length=50, pattern=r"^[a-z][a-z0-9_]*$")
    label: str = Field(..., max_length=100)
    sort_order: int = 0
    is_active: bool = True


class MarchTypeUpdate(BaseModel):
    # Không cho đổi code: sessions/audio_tracks đang tham chiếu và tên file nhạc sinh từ code.
    label: str | None = Field(None, max_length=100)
    sort_order: int | None = None
    is_active: bool | None = None


class MarchTypeOut(BaseModel):
    id: int
    code: str
    label: str
    sort_order: int
    is_active: bool

    class Config:
        from_attributes = True
