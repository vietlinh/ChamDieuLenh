from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.database import get_db
from app.models.user import UserAccount
from app.schemas.session import (
    ErrorRecordCreate,
    ErrorRecordOut,
    ScoreDeductRequest,
    ScoreOut,
    SessionCreate,
    SessionOut,
    SessionResultOut,
)
from app.services import session_service

router = APIRouter(prefix="/api/sessions", tags=["sessions"])


@router.post("", response_model=SessionOut, status_code=status.HTTP_201_CREATED)
def create_session(
    payload: SessionCreate,
    current_user: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return session_service.create_session(db, payload, current_user)


@router.get("", response_model=list[SessionOut])
def list_sessions(
    status_filter: str | None = Query(None, alias="status"),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return session_service.list_sessions(db, status_filter, skip, limit)


@router.get("/{session_id}/result", response_model=SessionResultOut)
def get_session_result(
    session_id: int,
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return session_service.get_session_result(db, session_id)


@router.delete("/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_session(
    session_id: int,
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session_service.delete_session(db, session_id)


@router.post("/{session_id}/phase/advance", response_model=SessionOut)
def advance_phase(
    session_id: int,
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return session_service.advance_phase(db, session_id)


@router.post("/{session_id}/complete", response_model=SessionOut)
def complete_session(
    session_id: int,
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return session_service.complete_session(db, session_id)


@router.post("/{session_id}/abort", response_model=SessionOut)
def abort_session(
    session_id: int,
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return session_service.abort_session(db, session_id)


@router.post("/{session_id}/errors", response_model=ErrorRecordOut, status_code=status.HTTP_201_CREATED)
def add_error(
    session_id: int,
    payload: ErrorRecordCreate,
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return session_service.add_error_record(db, session_id, payload)


@router.post("/{session_id}/score/deduct", response_model=ScoreOut)
def deduct_score(
    session_id: int,
    payload: ScoreDeductRequest,
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return session_service.deduct_score(db, session_id, payload.error_record_id, payload.amount)
