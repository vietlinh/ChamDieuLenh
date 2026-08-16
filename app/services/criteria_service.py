from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.audit_log import record_log
from app.core.exceptions import not_found
from app.models.criteria import Criteria
from app.schemas.criteria import CriteriaCreate, CriteriaOut, CriteriaUpdate
from app.services import march_type_service


def list_criteria(db: Session, march_type: str | None, active_only: bool) -> list[CriteriaOut]:
    q = db.query(Criteria)
    if march_type:
        # march_type NULL = tiêu chí dùng chung cho mọi loại động tác.
        q = q.filter(or_(Criteria.march_type == march_type, Criteria.march_type.is_(None)))
    if active_only:
        q = q.filter(Criteria.is_active == True)
    return [CriteriaOut.model_validate(c) for c in q.all()]


def create_criteria(db: Session, payload: CriteriaCreate, user_id: int | None = None) -> CriteriaOut:
    if payload.march_type is not None:
        march_type_service.require_active_code(db, payload.march_type)
    c = Criteria(**payload.model_dump())
    db.add(c)
    db.flush()
    record_log(db, "INFO", "CriteriaService", f"Thêm tiêu chí barem: {c.action} (id={c.id})", user_id=user_id)
    db.commit()
    db.refresh(c)
    return CriteriaOut.model_validate(c)


def update_criteria(db: Session, criteria_id: int, payload: CriteriaUpdate, user_id: int | None = None) -> CriteriaOut:
    c = db.query(Criteria).filter(Criteria.id == criteria_id).first()
    if not c:
        raise not_found("Criteria")
    # exclude_unset (không phải exclude_none) để client có thể đặt march_type về NULL = mọi loại.
    data = payload.model_dump(exclude_unset=True)
    if data.get("march_type") is not None:
        march_type_service.require_active_code(db, data["march_type"])
    for field, value in data.items():
        setattr(c, field, value)
    record_log(db, "INFO", "CriteriaService", f"Sửa tiêu chí barem: {c.action} (id={criteria_id})", user_id=user_id)
    db.commit()
    db.refresh(c)
    return CriteriaOut.model_validate(c)


def delete_criteria(db: Session, criteria_id: int, user_id: int | None = None) -> None:
    c = db.query(Criteria).filter(Criteria.id == criteria_id).first()
    if not c:
        raise not_found("Criteria")
    c.is_active = False
    record_log(db, "WARNING", "CriteriaService", f"Xóa (vô hiệu hóa) tiêu chí barem: {c.action} (id={criteria_id})", user_id=user_id)
    db.commit()
