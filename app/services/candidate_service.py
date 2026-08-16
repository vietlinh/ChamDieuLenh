from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.core.audit_log import record_log
from app.core.exceptions import conflict, not_found
from app.models.candidate import Candidate, Officer, Soldier
from app.models.user import Person
from app.schemas.candidate import CandidateCreate, CandidateOut, CandidateUpdate


def _build_out(c: Candidate) -> CandidateOut:
    p = c.person
    return CandidateOut(
        id=c.id,
        candidate_code=c.candidate_code,
        unit=c.unit,
        candidate_type=c.candidate_type,
        status=c.status,
        created_at=c.created_at,
        full_name=p.full_name,
        gender=p.gender,
        age=p.age,
        rank=p.rank,
        service_year=c.soldier.service_year if c.soldier else None,
        position_title=c.officer.position_title if c.officer else None,
    )


def list_candidates(db: Session, search: str | None, skip: int, limit: int):
    q = (
        db.query(Candidate)
        .join(Candidate.person)
        .options(joinedload(Candidate.person), joinedload(Candidate.soldier), joinedload(Candidate.officer))
    )
    if search:
        term = f"%{search}%"
        q = q.filter(
            or_(
                Person.full_name.ilike(term),
                Candidate.candidate_code.ilike(term),
                Candidate.unit.ilike(term),
            )
        )
    total = q.count()
    items = q.offset(skip).limit(limit).all()
    return total, [_build_out(c) for c in items]


def get_candidate(db: Session, candidate_id: int) -> Candidate:
    c = (
        db.query(Candidate)
        .options(joinedload(Candidate.person), joinedload(Candidate.soldier), joinedload(Candidate.officer))
        .filter(Candidate.id == candidate_id)
        .first()
    )
    if not c:
        raise not_found("Candidate")
    return c


def create_candidate(db: Session, payload: CandidateCreate, user_id: int | None = None) -> CandidateOut:
    existing = db.query(Candidate).filter(Candidate.candidate_code == payload.candidate_code).first()
    if existing:
        raise conflict(f"Candidate code '{payload.candidate_code}' already exists")

    person = Person(
        full_name=payload.person.full_name,
        gender=payload.person.gender,
        age=payload.person.age,
        rank=payload.person.rank,
        insignia=payload.person.insignia,
    )
    db.add(person)
    db.flush()

    candidate = Candidate(
        person_id=person.id,
        candidate_code=payload.candidate_code,
        unit=payload.unit,
        candidate_type=payload.candidate_type,
    )
    db.add(candidate)
    db.flush()

    if payload.candidate_type == "soldier":
        extra = payload.soldier or {}
        soldier = Soldier(
            candidate_id=candidate.id,
            service_year=payload.soldier.service_year if payload.soldier else None,
        )
        db.add(soldier)
    else:
        officer = Officer(
            candidate_id=candidate.id,
            position_title=payload.officer.position_title if payload.officer else None,
        )
        db.add(officer)

    record_log(
        db, "INFO", "CandidateService",
        f"Thêm thí sinh {candidate.candidate_code} - {payload.person.full_name}",
        user_id=user_id,
    )
    db.commit()
    db.refresh(candidate)
    candidate = get_candidate(db, candidate.id)
    return _build_out(candidate)


def update_candidate(db: Session, candidate_id: int, payload: CandidateUpdate, user_id: int | None = None) -> CandidateOut:
    candidate = get_candidate(db, candidate_id)

    if payload.unit is not None:
        candidate.unit = payload.unit
    if payload.status is not None:
        candidate.status = payload.status

    if payload.person:
        p = candidate.person
        if payload.person.full_name:
            p.full_name = payload.person.full_name
        if payload.person.gender:
            p.gender = payload.person.gender
        if payload.person.age is not None:
            p.age = payload.person.age
        if payload.person.rank is not None:
            p.rank = payload.person.rank

    if payload.soldier and candidate.soldier:
        if payload.soldier.service_year is not None:
            candidate.soldier.service_year = payload.soldier.service_year

    if payload.officer and candidate.officer:
        if payload.officer.position_title is not None:
            candidate.officer.position_title = payload.officer.position_title

    record_log(
        db, "INFO", "CandidateService",
        f"Sửa thí sinh {candidate.candidate_code} (id={candidate_id})",
        user_id=user_id,
    )
    db.commit()
    return _build_out(get_candidate(db, candidate_id))


def delete_candidate(db: Session, candidate_id: int, user_id: int | None = None) -> None:
    candidate = get_candidate(db, candidate_id)
    candidate.status = "inactive"
    record_log(
        db, "WARNING", "CandidateService",
        f"Xóa (vô hiệu hóa) thí sinh {candidate.candidate_code} (id={candidate_id})",
        user_id=user_id,
    )
    db.commit()
