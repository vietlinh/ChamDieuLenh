from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.database import get_db
from app.models.user import UserAccount
from app.schemas.criteria import CriteriaCreate, CriteriaOut, CriteriaUpdate
from app.services import criteria_service

router = APIRouter(prefix="/api/barem", tags=["barem"])


@router.get("/criteria", response_model=list[CriteriaOut])
def list_criteria(
    phase: str | None = Query(None, pattern="^(local|global)$"),
    march_type: str | None = Query(None, pattern="^(march|attention)$"),
    active_only: bool = Query(True),
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return criteria_service.list_criteria(db, phase, march_type, active_only)


@router.post("/criteria", response_model=CriteriaOut, status_code=status.HTTP_201_CREATED)
def create_criteria(
    payload: CriteriaCreate,
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return criteria_service.create_criteria(db, payload)


@router.put("/criteria/{criteria_id}", response_model=CriteriaOut)
def update_criteria(
    criteria_id: int,
    payload: CriteriaUpdate,
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return criteria_service.update_criteria(db, criteria_id, payload)


@router.delete("/criteria/{criteria_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_criteria(
    criteria_id: int,
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    criteria_service.delete_criteria(db, criteria_id)
