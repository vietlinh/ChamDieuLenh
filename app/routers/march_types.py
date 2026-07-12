from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_admin
from app.database import get_db
from app.models.user import UserAccount
from app.schemas.march_type import MarchTypeCreate, MarchTypeOut, MarchTypeUpdate
from app.services import march_type_service

router = APIRouter(prefix="/api/march-types", tags=["march-types"])


@router.get("", response_model=list[MarchTypeOut])
def list_march_types(
    active_only: bool = Query(False),
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return march_type_service.list_march_types(db, active_only)


@router.post("", response_model=MarchTypeOut, status_code=status.HTTP_201_CREATED)
def create_march_type(
    payload: MarchTypeCreate,
    _: UserAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return march_type_service.create_march_type(db, payload)


@router.put("/{march_type_id}", response_model=MarchTypeOut)
def update_march_type(
    march_type_id: int,
    payload: MarchTypeUpdate,
    _: UserAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return march_type_service.update_march_type(db, march_type_id, payload)


@router.delete("/{march_type_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_march_type(
    march_type_id: int,
    _: UserAccount = Depends(require_admin),
    db: Session = Depends(get_db),
):
    march_type_service.delete_march_type(db, march_type_id)
