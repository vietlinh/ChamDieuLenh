import mimetypes

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_admin
from app.database import get_db
from app.models.user import UserAccount
from app.schemas.audio import AudioResolveOut, AudioTrackOut
from app.services import audio_service

router = APIRouter(prefix="/api/audio", tags=["audio"])


@router.get("", response_model=list[AudioTrackOut])
def list_tracks(
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return audio_service.list_tracks(db)


@router.get("/resolve", response_model=AudioResolveOut)
def resolve_tracks(
    march_type: str = Query(...),
    phase: str = Query(...),
    practice_mode: str = Query(...),
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return audio_service.resolve_tracks(db, march_type, phase, practice_mode)


@router.post("", response_model=AudioTrackOut, status_code=status.HTTP_201_CREATED)
def upload_track(
    kind: str = Form(...),
    march_type: str = Form("march"),
    phase: str = Form("local"),
    practice_mode: str = Form("exam"),
    content_key: str = Form(""),
    duration_seconds: float = Form(0),
    file: UploadFile = File(...),
    _: UserAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return audio_service.upload_track(db, kind, march_type, phase, practice_mode, content_key, duration_seconds, file)


@router.delete("/{track_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_track(
    track_id: int,
    _: UserAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    audio_service.delete_track(db, track_id)


@router.get("/{track_id}/file")
def get_track_file(
    track_id: int,
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    path = audio_service.get_track_file(db, track_id)
    media_type = mimetypes.guess_type(path.name)[0] or "audio/mpeg"
    return FileResponse(path, media_type=media_type)
