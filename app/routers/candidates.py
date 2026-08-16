from fastapi import APIRouter, Depends, File, Query, UploadFile, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.core.exceptions import bad_request
from app.database import get_db
from app.models.user import UserAccount
from app.schemas.candidate import (
    CandidateCreate,
    CandidateListResponse,
    CandidateOut,
    CandidateUpdate,
    ImportConfirmRequest,
    ImportPreviewResponse,
)
from app.services import candidate_service
from app.utils.excel_importer import parse_excel

router = APIRouter(prefix="/api/candidates", tags=["candidates"])


@router.get("", response_model=CandidateListResponse)
def list_candidates(
    search: str | None = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    _: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    total, items = candidate_service.list_candidates(db, search, skip, limit)
    return CandidateListResponse(total=total, items=items)


@router.post("/import", response_model=ImportPreviewResponse, status_code=status.HTTP_200_OK)
def import_preview(
    file: UploadFile = File(...),
    _: UserAccount = Depends(get_current_user),
):
    if not file.filename.endswith((".xlsx", ".xls")):
        raise bad_request("Only .xlsx / .xls files are accepted")
    content = file.file.read()
    try:
        rows = parse_excel(content)
    except ValueError as e:
        raise bad_request(str(e))

    valid = sum(1 for r in rows if r.error is None)
    return ImportPreviewResponse(total=len(rows), valid=valid, errors=len(rows) - valid, rows=rows)


@router.post("/import/confirm", status_code=status.HTTP_201_CREATED)
def import_confirm(
    payload: ImportConfirmRequest,
    current_user: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    valid_rows = [r for r in payload.rows if r.error is None]
    created = 0
    skipped = 0
    for row in valid_rows:
        from app.schemas.candidate import CandidateCreate, PersonInfo
        try:
            candidate_service.create_candidate(
                db,
                CandidateCreate(
                    candidate_code=row.candidate_code,
                    unit=row.unit,
                    candidate_type=row.candidate_type,
                    person=PersonInfo(
                        full_name=row.full_name,
                        gender=row.gender,
                        rank=row.rank,
                    ),
                ),
                current_user.id,
            )
            created += 1
        except Exception:
            skipped += 1
    return {"created": created, "skipped": skipped}


@router.post("", response_model=CandidateOut, status_code=status.HTTP_201_CREATED)
def create_candidate(
    payload: CandidateCreate,
    current_user: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return candidate_service.create_candidate(db, payload, current_user.id)


@router.put("/{candidate_id}", response_model=CandidateOut)
def update_candidate(
    candidate_id: int,
    payload: CandidateUpdate,
    current_user: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return candidate_service.update_candidate(db, candidate_id, payload, current_user.id)


@router.delete("/{candidate_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_candidate(
    candidate_id: int,
    current_user: UserAccount = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    candidate_service.delete_candidate(db, candidate_id, current_user.id)
