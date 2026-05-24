from sqlalchemy.orm import Session

from app.core.exceptions import not_found
from app.models.criteria import Criteria
from app.schemas.criteria import CriteriaCreate, CriteriaOut, CriteriaUpdate


def list_criteria(db: Session, phase: str | None, march_type: str | None, active_only: bool) -> list[CriteriaOut]:
    q = db.query(Criteria)
    if phase:
        q = q.filter(Criteria.phase == phase)
    if march_type:
        q = q.filter(Criteria.march_type.in_([march_type, "both"]))
    if active_only:
        q = q.filter(Criteria.is_active == True)
    return [CriteriaOut.model_validate(c) for c in q.all()]


def create_criteria(db: Session, payload: CriteriaCreate) -> CriteriaOut:
    c = Criteria(**payload.model_dump())
    db.add(c)
    db.commit()
    db.refresh(c)
    return CriteriaOut.model_validate(c)


def update_criteria(db: Session, criteria_id: int, payload: CriteriaUpdate) -> CriteriaOut:
    c = db.query(Criteria).filter(Criteria.id == criteria_id).first()
    if not c:
        raise not_found("Criteria")
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(c, field, value)
    db.commit()
    db.refresh(c)
    return CriteriaOut.model_validate(c)


def delete_criteria(db: Session, criteria_id: int) -> None:
    c = db.query(Criteria).filter(Criteria.id == criteria_id).first()
    if not c:
        raise not_found("Criteria")
    c.is_active = False
    db.commit()
