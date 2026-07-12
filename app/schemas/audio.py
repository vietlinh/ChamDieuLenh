from pydantic import BaseModel


class AudioTrackOut(BaseModel):
    id: int
    name: str
    note: str | None
    file_path: str
    duration_seconds: float

    class Config:
        from_attributes = True
