from datetime import datetime
from pathlib import Path

from fastapi import UploadFile
from sqlalchemy.orm import Session, joinedload

from app.config import settings
from app.core.audit_log import record_log as _log
from app.core.exceptions import bad_request, not_found
from app.models.candidate import Candidate
from app.models.criteria import Criteria
from app.models.evidence import ErrorRecord, SessionVideo, SnapshotEvidence, VideoEvidence
from app.models.score import Score, ScoreDeductionLog
from app.models.session import ObservationSession
from app.models.user import UserAccount
from app.services import march_type_service
from app.schemas.session import (
    ErrorRecordCreate,
    ErrorRecordOut,
    ErrorRecordResultOut,
    ScoreOut,
    SessionCreate,
    SessionOut,
    SessionResultOut,
    SessionReviewIn,
    SessionVideoOut,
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
        category=e.category,
        criterion_action=e.criterion.action if e.criterion else None,
        detail=e.detail,
        deduction=float(e.deduction),
        status=e.status,
        detected_at=e.detected_at,
        offset_seconds=e.offset_seconds,
        has_snapshot=e.snapshot_evidence is not None,
        has_video=e.video_evidence is not None,
        snapshot_id=e.snapshot_evidence.id if e.snapshot_evidence else None,
        video_id=e.video_evidence.id if e.video_evidence else None,
    )


def create_session(db: Session, payload: SessionCreate, user: UserAccount) -> SessionOut:
    candidate = db.query(Candidate).filter(Candidate.id == payload.candidate_id).first()
    if not candidate:
        raise not_found("Candidate")
    march_type_service.require_active_code(db, payload.march_type)

    session = ObservationSession(
        candidate_id=payload.candidate_id,
        user_id=user.id,
        practice_mode=payload.practice_mode,
        march_type=payload.march_type,
        strictness=payload.strictness,
        status="running",
    )
    db.add(session)
    db.flush()

    if payload.practice_mode == "exam":
        score = Score(session_id=session.id, value=100.00, modified_times=0, is_failed=False)
        db.add(score)

    _log(db, "INFO", "SessionService", f"Session {session.id} created for candidate {payload.candidate_id}", session.id, user.id)
    db.commit()
    db.refresh(session)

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
        errors=[_error_out(e) for e in session.error_records],
        video=SessionVideoOut.model_validate(session.video) if session.video else None,
    )


def delete_session(db: Session, session_id: int) -> None:
    session = db.query(ObservationSession).filter(ObservationSession.id == session_id).first()
    if not session:
        raise not_found("Session")
    candidate_name = session.candidate.person.full_name if session.candidate and session.candidate.person else None
    # session_id=None: xóa phiên sẽ cascade xóa luôn log gắn với session_id đó,
    # nên nhật ký xóa phải đứng độc lập (thông tin nhận dạng ghi thẳng vào message).
    _log(
        db,
        "WARNING",
        "SessionService",
        f"Xóa phiên chấm #{session_id} (thí sinh: {candidate_name or session.candidate_id})",
        None,
        session.user_id,
    )
    db.delete(session)
    db.commit()


def complete_session(db: Session, session_id: int) -> SessionOut:
    session = db.query(ObservationSession).filter(ObservationSession.id == session_id).first()
    if not session:
        raise not_found("Session")
    if session.status != "running":
        raise bad_request("Session is not running")

    _finalize_session(db, session)
    db.commit()
    return _session_out(_load_session(db, session_id))


def _finalize_session(db: Session, session: ObservationSession) -> None:
    """Chốt trạng thái đạt/không đạt. Chỉ ghi vào transaction, caller commit."""
    session.ended_at = datetime.utcnow()
    if session.practice_mode == "exam":
        score = db.query(Score).filter(Score.session_id == session.id).first()
        session.status = "failed" if score and score.is_failed else "passed"
    else:
        session.status = "passed"
    _log(db, "INFO", "SessionService", f"Session {session.id} completed with status {session.status}", session.id, session.user_id)


def abort_session(db: Session, session_id: int) -> SessionOut:
    session = db.query(ObservationSession).filter(ObservationSession.id == session_id).first()
    if not session:
        raise not_found("Session")
    if session.status != "running":
        raise bad_request("Session is not running")

    session.status = "aborted"
    session.ended_at = datetime.utcnow()
    _log(db, "WARNING", "SessionService", f"Session {session_id} aborted", session_id, session.user_id)
    db.commit()
    return _session_out(_load_session(db, session_id))


def add_error_record(db: Session, session_id: int, payload: ErrorRecordCreate) -> ErrorRecordResultOut:
    """Ghi một lỗi hoặc một "mốc lỗi" (criterion_id = NULL) vào phiên đang chấm."""
    session = db.query(ObservationSession).filter(ObservationSession.id == session_id).first()
    if not session:
        raise not_found("Session")
    if session.status != "running":
        raise bad_request("Session is not running")

    criterion = _require_criterion(db, session, payload.criterion_id) if payload.criterion_id is not None else None

    # Điểm trừ và phân loại lấy từ barem, không nhận từ client (BR: toàn vẹn điểm thi).
    error = ErrorRecord(
        session_id=session_id,
        criterion_id=criterion.id if criterion else None,
        category=criterion.category if criterion else None,
        detail=payload.detail,
        deduction=criterion.weight if criterion else 0,
        offset_seconds=payload.offset_seconds,
        status="pending",
    )
    db.add(error)
    db.flush()

    score_out = None
    # Mốc lỗi chưa có tiêu chí thì không thể chốt/trừ điểm — phải qua khâu review.
    if payload.auto_confirm and criterion:
        error.status = "confirmed"
        if session.practice_mode == "exam":
            score_out = _apply_deduction(db, session, error)

    db.commit()
    db.refresh(error)
    return ErrorRecordResultOut(error=_error_out(error), score=score_out)


def review_session(db: Session, session_id: int, payload: SessionReviewIn) -> SessionResultOut:
    """Chốt khâu review: gán tiêu chí barem cho từng mốc lỗi, trừ điểm, rồi kết thúc phiên.

    Toàn bộ chạy trong một transaction để điểm số không bị chốt dở dang. Mốc còn
    pending mà client không gửi lên được coi là bỏ qua (dismissed).
    """
    session = db.query(ObservationSession).filter(ObservationSession.id == session_id).first()
    if not session:
        raise not_found("Session")
    if session.status != "running":
        raise bad_request("Session is not running")

    pending = {
        e.id: e
        for e in db.query(ErrorRecord)
        .filter(ErrorRecord.session_id == session_id, ErrorRecord.status == "pending")
        .all()
    }
    seen: set[int] = set()
    for item in payload.items:
        if item.error_record_id not in pending:
            raise bad_request(f"Error record {item.error_record_id} is not a pending mark of this session")
        if item.error_record_id in seen:
            raise bad_request(f"Error record {item.error_record_id} appears twice in review")
        seen.add(item.error_record_id)

    # Trừ điểm theo đúng thứ tự thời gian phạm lỗi để nhật ký trừ điểm đọc được.
    ordered = sorted(
        payload.items,
        key=lambda it: (
            pending[it.error_record_id].offset_seconds
            if pending[it.error_record_id].offset_seconds is not None
            else float("inf"),
            pending[it.error_record_id].detected_at,
            it.error_record_id,
        ),
    )

    confirmed = 0
    for item in ordered:
        error = pending.pop(item.error_record_id)
        if item.criterion_id is None:
            error.status = "dismissed"
            continue
        criterion = _require_criterion(db, session, item.criterion_id)
        error.criterion_id = criterion.id
        error.category = criterion.category
        error.deduction = criterion.weight
        error.detail = item.detail
        error.status = "confirmed"
        db.flush()
        if session.practice_mode == "exam":
            _apply_deduction(db, session, error)
        confirmed += 1

    for leftover in pending.values():
        leftover.status = "dismissed"

    _log(
        db,
        "INFO",
        "SessionService",
        f"Session {session_id} reviewed: {confirmed} error(s) confirmed, {len(seen) - confirmed + len(pending)} skipped",
        session_id,
        session.user_id,
    )

    if payload.complete:
        _finalize_session(db, session)
    db.commit()
    return get_session_result(db, session_id)


def confirm_error_record(db: Session, session_id: int, error_record_id: int) -> ErrorRecordResultOut:
    session, error = _load_pending_error(db, session_id, error_record_id)
    if error.criterion_id is None:
        raise bad_request("Error record has no criterion assigned yet — review it first")
    error.status = "confirmed"
    score_out = None
    if session.practice_mode == "exam":
        score_out = _apply_deduction(db, session, error)
    db.commit()
    db.refresh(error)
    return ErrorRecordResultOut(error=_error_out(error), score=score_out)


def dismiss_error_record(db: Session, session_id: int, error_record_id: int) -> ErrorRecordResultOut:
    session, error = _load_pending_error(db, session_id, error_record_id)
    error.status = "dismissed"
    db.commit()
    db.refresh(error)
    return ErrorRecordResultOut(error=_error_out(error), score=None)


def _load_pending_error(db: Session, session_id: int, error_record_id: int) -> tuple[ObservationSession, ErrorRecord]:
    session = db.query(ObservationSession).filter(ObservationSession.id == session_id).first()
    if not session:
        raise not_found("Session")
    if session.status != "running":
        raise bad_request("Session is not running")
    error = (
        db.query(ErrorRecord)
        .filter(ErrorRecord.id == error_record_id, ErrorRecord.session_id == session_id)
        .first()
    )
    if not error:
        raise not_found("ErrorRecord")
    if error.status != "pending":
        raise bad_request(f"Error record already {error.status}")
    return session, error


def _require_criterion(db: Session, session: ObservationSession, criterion_id: int) -> Criteria:
    criterion = (
        db.query(Criteria)
        .filter(Criteria.id == criterion_id, Criteria.is_active == True)
        .first()
    )
    if not criterion:
        raise not_found("Criteria")
    # march_type NULL = tiêu chí áp dụng cho mọi loại động tác.
    if criterion.march_type is not None and criterion.march_type != session.march_type:
        raise bad_request(f"Criterion does not apply to march type '{session.march_type}'")
    return criterion


def _apply_deduction(db: Session, session: ObservationSession, error: ErrorRecord) -> ScoreOut:
    """Trừ điểm theo bản ghi lỗi. Chỉ flush, không commit — caller commit trọn transaction."""
    score = db.query(Score).filter(Score.session_id == session.id).first()
    if not score:
        raise not_found("Score")

    amount = float(error.deduction)
    score_before = float(score.value)
    score_after = max(0.0, score_before - amount)

    db.add(
        ScoreDeductionLog(
            session_id=session.id,
            error_record_id=error.id,
            amount=amount,
            score_before=score_before,
            score_after=score_after,
        )
    )
    score.value = score_after
    score.modified_times += 1

    # Ngưỡng trượt chỉ đánh dấu trên điểm; phiên vẫn "running" để người chấm review
    # hết các mốc lỗi còn lại, trạng thái đạt/không đạt chốt ở _finalize_session.
    if score_after < 50 and not score.is_failed:
        score.is_failed = True
        _log(db, "WARNING", "SessionService", f"Session {session.id} below passing score (< 50)", session.id, session.user_id)

    db.flush()
    return ScoreOut(
        session_id=session.id,
        value=score_after,
        modified_times=score.modified_times,
        is_failed=score.is_failed,
        updated_at=score.updated_at,
    )


def save_session_video(db: Session, session_id: int, duration_seconds: float, file: UploadFile) -> SessionVideoOut:
    """Lưu video ghi hình toàn phiên; upload lại sẽ thay video cũ (mỗi phiên một video)."""
    session = db.query(ObservationSession).filter(ObservationSession.id == session_id).first()
    if not session:
        raise not_found("Session")

    content = file.file.read()
    if not content:
        raise bad_request("Empty video file")

    dest_dir = Path(settings.DATA_DIR) / "videos" / str(session_id)
    dest_dir.mkdir(parents=True, exist_ok=True)
    ext = Path(file.filename or "").suffix.lower() or ".webm"
    dest_path = dest_dir / f"session_{datetime.utcnow().strftime('%Y%m%d%H%M%S')}{ext}"
    dest_path.write_bytes(content)

    relative_path = str(dest_path.relative_to(Path(settings.DATA_DIR)))
    size_mb = round(len(content) / (1024 * 1024), 2)

    video = db.query(SessionVideo).filter(SessionVideo.session_id == session_id).first()
    if video:
        old_path = Path(settings.DATA_DIR) / video.video_path
        if old_path.is_file() and old_path != dest_path:
            old_path.unlink(missing_ok=True)
        video.video_path = relative_path
        video.duration_seconds = duration_seconds or None
        video.file_size_mb = size_mb
        video.created_at = datetime.utcnow()
    else:
        video = SessionVideo(
            session_id=session_id,
            video_path=relative_path,
            duration_seconds=duration_seconds or None,
            file_size_mb=size_mb,
        )
        db.add(video)
    db.commit()
    db.refresh(video)
    return SessionVideoOut.model_validate(video)


def save_session_video_secondary(db: Session, session_id: int, duration_seconds: float, file: UploadFile) -> dict:
    """Video toàn phiên từ camera thứ hai (song song với camera chính).

    Không có bảng riêng: lưu file cạnh video chính với tên cố định theo
    session_id nên lần ghi lại sẽ tự ghi đè — không cần đổi schema DB.
    """
    session = db.query(ObservationSession).filter(ObservationSession.id == session_id).first()
    if not session:
        raise not_found("Session")

    content = file.file.read()
    if not content:
        raise bad_request("Empty video file")

    dest_dir = Path(settings.DATA_DIR) / "videos" / str(session_id)
    dest_dir.mkdir(parents=True, exist_ok=True)
    ext = Path(file.filename or "").suffix.lower() or ".webm"
    dest_path = dest_dir / f"session_secondary{ext}"
    dest_path.write_bytes(content)

    relative_path = str(dest_path.relative_to(Path(settings.DATA_DIR)))
    return {
        "session_id": session_id,
        "video_path": relative_path,
        "duration_seconds": duration_seconds or None,
        "file_size_mb": round(len(content) / (1024 * 1024), 2),
    }


def get_session_video_secondary_file(session_id: int) -> Path:
    dest_dir = Path(settings.DATA_DIR) / "videos" / str(session_id)
    matches = sorted(dest_dir.glob("session_secondary.*"))
    if not matches:
        raise not_found("Secondary session video file")
    return matches[0]


def get_session_video_file(db: Session, session_id: int) -> Path:
    video = db.query(SessionVideo).filter(SessionVideo.session_id == session_id).first()
    if not video:
        raise not_found("SessionVideo")
    path = Path(settings.DATA_DIR) / video.video_path
    if not path.is_file():
        raise not_found("Session video file")
    return path


def _load_session(db: Session, session_id: int) -> ObservationSession | None:
    return (
        db.query(ObservationSession)
        .options(
            joinedload(ObservationSession.candidate).joinedload(Candidate.person),
            joinedload(ObservationSession.score),
            joinedload(ObservationSession.error_records).joinedload(ErrorRecord.snapshot_evidence),
            joinedload(ObservationSession.error_records).joinedload(ErrorRecord.video_evidence),
            joinedload(ObservationSession.error_records).joinedload(ErrorRecord.criterion),
            joinedload(ObservationSession.video),
        )
        .filter(ObservationSession.id == session_id)
        .first()
    )


