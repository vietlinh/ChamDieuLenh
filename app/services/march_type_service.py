from sqlalchemy.orm import Session

from app.core.exceptions import bad_request, not_found
from app.models.criteria import Criteria
from app.models.march_type import MarchType
from app.models.session import ObservationSession
from app.schemas.march_type import MarchTypeCreate, MarchTypeOut, MarchTypeUpdate


def list_march_types(db: Session, active_only: bool) -> list[MarchTypeOut]:
    q = db.query(MarchType)
    if active_only:
        q = q.filter(MarchType.is_active == True)
    items = q.order_by(MarchType.sort_order, MarchType.id).all()
    return [MarchTypeOut.model_validate(m) for m in items]


def create_march_type(db: Session, payload: MarchTypeCreate) -> MarchTypeOut:
    if payload.code == "both":
        raise bad_request("Code 'both' is reserved")
    existing = db.query(MarchType).filter(MarchType.code == payload.code).first()
    if existing:
        raise bad_request(f"March type code '{payload.code}' already exists")
    m = MarchType(**payload.model_dump())
    db.add(m)
    db.commit()
    db.refresh(m)
    return MarchTypeOut.model_validate(m)


def update_march_type(db: Session, march_type_id: int, payload: MarchTypeUpdate) -> MarchTypeOut:
    m = db.query(MarchType).filter(MarchType.id == march_type_id).first()
    if not m:
        raise not_found("MarchType")
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(m, field, value)
    db.commit()
    db.refresh(m)
    return MarchTypeOut.model_validate(m)


def delete_march_type(db: Session, march_type_id: int) -> None:
    """Xóa hẳn nếu chưa có dữ liệu tham chiếu; nếu đã dùng thì chuyển sang ngừng kích hoạt."""
    m = db.query(MarchType).filter(MarchType.id == march_type_id).first()
    if not m:
        raise not_found("MarchType")
    if _is_referenced(db, m.code):
        m.is_active = False
    else:
        db.delete(m)
    db.commit()


def require_active_code(db: Session, code: str) -> None:
    """Chặn tạo dữ liệu mới với loại động tác không tồn tại hoặc đã ngừng kích hoạt."""
    m = db.query(MarchType).filter(MarchType.code == code, MarchType.is_active == True).first()
    if not m:
        raise bad_request(f"Unknown or inactive march type '{code}'")


def _is_referenced(db: Session, code: str) -> bool:
    return (
        db.query(ObservationSession.id).filter(ObservationSession.march_type == code).first() is not None
        or db.query(Criteria.id).filter(Criteria.march_type == code).first() is not None
    )
