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
    march_type: str | None = Query(None, max_length=50),
    active_only: bool = Query(True),
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return criteria_service.list_criteria(db, march_type, active_only)


@router.post("/criteria", response_model=CriteriaOut, status_code=status.HTTP_201_CREATED)
def create_criteria(
    payload: CriteriaCreate,
    current_user: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return criteria_service.create_criteria(db, payload, current_user.id)


@router.put("/criteria/{criteria_id}", response_model=CriteriaOut)
def update_criteria(
    criteria_id: int,
    payload: CriteriaUpdate,
    current_user: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return criteria_service.update_criteria(db, criteria_id, payload, current_user.id)


@router.delete("/criteria/{criteria_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_criteria(
    criteria_id: int,
    current_user: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    criteria_service.delete_criteria(db, criteria_id, current_user.id)
