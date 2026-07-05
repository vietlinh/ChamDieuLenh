from datetime import datetime

from sqlalchemy.orm import Session, joinedload

from app.config import settings
from app.core.exceptions import bad_request, not_found
from app.models.candidate import Candidate
from app.models.config import LogEntry
from app.models.evidence import ErrorRecord, SnapshotEvidence, VideoEvidence
from app.models.score import Score, ScoreDeductionLog
from app.models.session import ObservationSession
from app.models.user import UserAccount
from app.schemas.session import (
    ErrorRecordCreate,
    ErrorRecordOut,
    ScoreOut,
    SessionCreate,
    SessionOut,
    SessionResultOut,
)


def _session_out(s: ObservationSession) -> SessionOut:
    score_val = float(s.score.value) if s.score else None
    is_failed = s.score.is_failed if s.score else None
    candidate_name = s.candidate.person.full_name if s.candidate and s.candidate.person else None
    candidate_code = s.candidate.candidate_code if s.candidate else None
    return SessionOut(
        id=s.id,
        candidate_id=s.candidate_id,
        user_id=s.user_id,
        practice_mode=s.practice_mode,
        march_type=s.march_type,
        strictness=s.strictness,
        phase=s.phase,
        status=s.status,
        started_at=s.started_at,
        ended_at=s.ended_at,
        candidate_name=candidate_name,
        candidate_code=candidate_code,
        score=score_val,
        is_failed=is_failed,
    )


def _error_out(e: ErrorRecord) -> ErrorRecordOut:
    return ErrorRecordOut(
        id=e.id,
        session_id=e.session_id,
        criterion_id=e.criterion_id,
        phase=e.phase,
        category=e.category,
        detail=e.detail,
        deduction=float(e.deduction),
        detected_at=e.detected_at,
        has_snapshot=e.snapshot_evidence is not None,
        has_video=e.video_evidence is not None,
        snapshot_id=e.snapshot_evidence.id if e.snapshot_evidence else None,
        video_id=e.video_evidence.id if e.video_evidence else None,
    )


def create_session(db: Session, payload: SessionCreate, user: UserAccount) -> SessionOut:
    candidate = db.query(Candidate).filter(Candidate.id == payload.candidate_id).first()
    if not candidate:
        raise not_found("Candidate")

    session = ObservationSession(
        candidate_id=payload.candidate_id,
        user_id=user.id,
        practice_mode=payload.practice_mode,
        march_type=payload.march_type,
        strictness=payload.strictness,
        phase="local",
        status="running",
    )
    db.add(session)
    db.flush()

    if payload.practice_mode == "exam":
        score = Score(session_id=session.id, value=100.00, modified_times=0, is_failed=False)
        db.add(score)

    db.commit()
    db.refresh(session)
    _log(db, "INFO", "SessionService", f"Session {session.id} created for candidate {payload.candidate_id}", session.id, user.id)

    session = _load_session(db, session.id)
    return _session_out(session)


def list_sessions(db: Session, status: str | None, skip: int, limit: int) -> list[SessionOut]:
    q = (
        db.query(ObservationSession)
        .options(
            joinedload(ObservationSession.candidate).joinedload(Candidate.person),
            joinedload(ObservationSession.score),
        )
        .order_by(ObservationSession.started_at.desc())
    )
    if status and status != "all":
        q = q.filter(ObservationSession.status == status)
    items = q.offset(skip).limit(limit).all()
    return [_session_out(s) for s in items]


def get_session_result(db: Session, session_id: int) -> SessionResultOut:
    session = _load_session(db, session_id)
    if not session:
        raise not_found("Session")

    local_errors = [e for e in session.error_records if e.phase == "local"]
    global_errors = [e for e in session.error_records if e.phase == "global"]

    score_out = None
    if session.score:
        score_out = ScoreOut(
            session_id=session.id,
            value=float(session.score.value),
            modified_times=session.score.modified_times,
            is_failed=session.score.is_failed,
            updated_at=session.score.updated_at,
        )

    return SessionResultOut(
        session=_session_out(session),
        score=score_out,
        local_errors=[_error_out(e) for e in local_errors],
        global_errors=[_error_out(e) for e in global_errors],
    )


def delete_session(db: Session, session_id: int) -> None:
    session = db.query(ObservationSession).filter(ObservationSession.id == session_id).first()
    if not session:
        raise not_found("Session")
    db.delete(session)
    db.commit()


def advance_phase(db: Session, session_id: int) -> SessionOut:
    session = db.query(ObservationSession).filter(ObservationSession.id == session_id).first()
    if not session:
        raise not_found("Session")
    if session.status != "running":
        raise bad_request("Session is not running")
    if session.phase != "local":
        raise bad_request("Session is not in local phase")

    session.phase = "global"
    db.commit()
    _log(db, "INFO", "SessionService", f"Session {session_id} advanced to global phase", session_id, session.user_id)
    return _session_out(_load_session(db, session_id))


def complete_session(db: Session, session_id: int) -> SessionOut:
    session = db.query(ObservationSession).filter(ObservationSession.id == session_id).first()
    if not session:
        raise not_found("Session")
    if session.status != "running":
        raise bad_request("Session is not running")

    session.phase = "done"
    session.ended_at = datetime.utcnow()
    if session.practice_mode == "exam":
        score = db.query(Score).filter(Score.session_id == session_id).first()
        session.status = "failed" if score and score.is_failed else "passed"
    else:
        session.status = "passed"
    db.commit()
    _log(db, "INFO", "SessionService", f"Session {session_id} completed with status {session.status}", session_id, session.user_id)
    return _session_out(_load_session(db, session_id))


def abort_session(db: Session, session_id: int) -> SessionOut:
    session = db.query(ObservationSession).filter(ObservationSession.id == session_id).first()
    if not session:
        raise not_found("Session")
    if session.status != "running":
        raise bad_request("Session is not running")

    session.phase = "aborted"
    session.status = "aborted"
    session.ended_at = datetime.utcnow()
    db.commit()
    _log(db, "WARNING", "SessionService", f"Session {session_id} aborted", session_id, session.user_id)
    return _session_out(_load_session(db, session_id))


def add_error_record(db: Session, session_id: int, payload: ErrorRecordCreate) -> ErrorRecordOut:
    session = db.query(ObservationSession).filter(ObservationSession.id == session_id).first()
    if not session:
        raise not_found("Session")
    if session.status != "running":
        raise bad_request("Session is not running")

    error = ErrorRecord(
        session_id=session_id,
        criterion_id=payload.criterion_id,
        phase=payload.phase,
        category=payload.category,
        detail=payload.detail,
        deduction=payload.deduction,
    )
    db.add(error)
    db.commit()
    db.refresh(error)
    return _error_out(error)


def deduct_score(db: Session, session_id: int, error_record_id: int, amount: float) -> ScoreOut:
    session = db.query(ObservationSession).filter(ObservationSession.id == session_id).first()
    if not session:
        raise not_found("Session")
    if session.practice_mode != "exam":
        raise bad_request("Score deduction only applies to exam mode")

    score = db.query(Score).filter(Score.session_id == session_id).first()
    if not score:
        raise not_found("Score")

    score_before = float(score.value)
    score_after = max(0.0, score_before - amount)

    log = ScoreDeductionLog(
        session_id=session_id,
        error_record_id=error_record_id,
        amount=amount,
        score_before=score_before,
        score_after=score_after,
    )
    db.add(log)

    score.value = score_after
    score.modified_times += 1

    if score_after < 50:
        score.is_failed = True
        session.status = "failed"
        session.ended_at = datetime.utcnow()
        _log(db, "WARNING", "SessionService", f"Session {session_id} failed (score < 50)", session_id, session.user_id)

    db.commit()
    db.refresh(score)
    return ScoreOut(
        session_id=session_id,
        value=float(score.value),
        modified_times=score.modified_times,
        is_failed=score.is_failed,
        updated_at=score.updated_at,
    )


def _load_session(db: Session, session_id: int) -> ObservationSession | None:
    return (
        db.query(ObservationSession)
        .options(
            joinedload(ObservationSession.candidate).joinedload(Candidate.person),
            joinedload(ObservationSession.score),
            joinedload(ObservationSession.error_records).joinedload(ErrorRecord.snapshot_evidence),
            joinedload(ObservationSession.error_records).joinedload(ErrorRecord.video_evidence),
        )
        .filter(ObservationSession.id == session_id)
        .first()
    )


def _log(db: Session, level: str, source: str, message: str, session_id: int | None = None, user_id: int | None = None) -> None:
    entry = LogEntry(level=level, source=source, message=message, session_id=session_id, user_id=user_id, runtime_mode=settings.RUNTIME_MODE)
    db.add(entry)
    db.commit()
