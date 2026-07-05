from datetime import datetime
from pydantic import BaseModel


class AudioTrackOut(BaseModel):
    id: int
    track_type: str
    march_type: str
    phase: str
    practice_mode: str
    file_path: str
    duration_seconds: float
    content_key: str
    is_active: bool

    class Config:
        from_attributes = True


class AudioResolveOut(BaseModel):
    command: AudioTrackOut | None
    music: AudioTrackOut | None
