from io import BytesIO

import openpyxl

from app.schemas.candidate import ImportPreviewRow

REQUIRED_COLUMNS = {"candidate_code", "full_name", "unit", "candidate_type", "gender"}
VALID_TYPES = {"soldier", "officer"}
VALID_GENDERS = {"male", "female", "other"}


def parse_excel(file_bytes: bytes) -> list[ImportPreviewRow]:
    wb = openpyxl.load_workbook(BytesIO(file_bytes), read_only=True, data_only=True)
    ws = wb.active

    rows = list(ws.iter_rows(values_only=True))
    if not rows:
        return []

    headers = [str(h).strip().lower() if h else "" for h in rows[0]]
    missing = REQUIRED_COLUMNS - set(headers)
    if missing:
        raise ValueError(f"Missing required columns: {', '.join(missing)}")

    col = {h: i for i, h in enumerate(headers)}
    preview_rows: list[ImportPreviewRow] = []

    for row_idx, row in enumerate(rows[1:], start=2):
        def cell(name: str):
            idx = col.get(name)
            v = row[idx] if idx is not None and idx < len(row) else None
            return str(v).strip() if v is not None else ""

        candidate_code = cell("candidate_code")
        full_name = cell("full_name")
        unit = cell("unit")
        candidate_type = cell("candidate_type").lower()
        gender = cell("gender").lower()
        rank = cell("rank") if "rank" in col else None

        errors = []
        if not candidate_code:
            errors.append("candidate_code is empty")
        if not full_name:
            errors.append("full_name is empty")
        if not unit:
            errors.append("unit is empty")
        if candidate_type not in VALID_TYPES:
            errors.append(f"candidate_type must be soldier or officer, got '{candidate_type}'")
        if gender not in VALID_GENDERS:
            errors.append(f"gender must be male/female/other, got '{gender}'")

        preview_rows.append(
            ImportPreviewRow(
                row=row_idx,
                candidate_code=candidate_code,
                full_name=full_name,
                unit=unit,
                candidate_type=candidate_type,
                rank=rank or None,
                gender=gender,
                error="; ".join(errors) if errors else None,
            )
        )

    wb.close()
    return preview_rows
