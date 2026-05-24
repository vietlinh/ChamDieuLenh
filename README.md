# Chấm Điều Lệnh – Backend API

FastAPI · MySQL · SQLAlchemy · JWT

## Yêu cầu

- Python 3.11+
- MySQL 8.0

## Cài đặt

```bash
pip install -r requirements.txt
```

## Cấu hình

Chỉnh file `.env` theo môi trường:

```env
DATABASE_URL=mysql+pymysql://<user>:<password>@localhost:3306/chamdieulenh
SECRET_KEY=<chuỗi ngẫu nhiên ≥ 32 ký tự>
ACCESS_TOKEN_EXPIRE_MINUTES=480
DATA_DIR=./data
RUNTIME_MODE=dev   # hoặc release
```

## Tạo database

```sql
-- Trong MySQL client:
source create_db.sql
```

## Chạy migration

```bash
python -m alembic upgrade head
```

## Khởi động server

```bash
python run.py
# hoặc
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Truy cập tài liệu API: http://localhost:8000/docs

## Cấu trúc project

```
app/
├── main.py              # FastAPI app, CORS, routers
├── config.py            # Settings từ .env
├── database.py          # SQLAlchemy engine & session
├── core/
│   ├── security.py      # JWT, bcrypt
│   ├── deps.py          # get_current_user, require_admin
│   └── exceptions.py    # HTTP exception helpers
├── models/              # SQLAlchemy ORM (17 bảng)
│   ├── user.py          # persons, user_accounts, token_blacklist
│   ├── candidate.py     # candidates, soldiers, officers
│   ├── session.py       # observation_sessions
│   ├── score.py         # scores, score_deduction_logs
│   ├── evidence.py      # error_records, snapshot/video_evidences
│   ├── criteria.py      # criteria (barem)
│   └── config.py        # audio_tracks, log_entries, search_history, user_feedbacks
├── schemas/             # Pydantic request/response models
├── routers/             # API endpoints
│   ├── auth.py          # /api/auth/*
│   ├── candidates.py    # /api/candidates/*
│   ├── barem.py         # /api/barem/criteria/*
│   ├── sessions.py      # /api/sessions/*
│   └── evidence.py      # /api/evidence/*
├── services/            # Business logic
└── utils/
    └── excel_importer.py
```

## Danh sách API Endpoints

| Method | Endpoint | Chức năng |
|--------|----------|-----------|
| POST | /api/auth/register | Đăng ký tài khoản |
| POST | /api/auth/login | Đăng nhập → JWT |
| POST | /api/auth/logout | Đăng xuất (blacklist token) |
| PUT | /api/auth/change-password | Đổi mật khẩu |
| POST | /api/auth/reset-password | Reset mật khẩu |
| GET | /api/candidates | Danh sách thí sinh (full-text search) |
| POST | /api/candidates/import | Preview import Excel |
| POST | /api/candidates/import/confirm | Xác nhận import |
| POST | /api/candidates | Tạo thí sinh mới |
| PUT | /api/candidates/{id} | Cập nhật thí sinh |
| DELETE | /api/candidates/{id} | Xoá mềm thí sinh |
| GET | /api/barem/criteria | Lấy danh sách barem |
| POST | /api/barem/criteria | Thêm tiêu chí |
| PUT | /api/barem/criteria/{id} | Sửa tiêu chí |
| DELETE | /api/barem/criteria/{id} | Xoá mềm tiêu chí |
| POST | /api/sessions | Tạo phiên chấm |
| GET | /api/sessions | Lịch sử phiên chấm |
| GET | /api/sessions/{id}/result | Kết quả đầy đủ phiên chấm |
| DELETE | /api/sessions/{id} | Xoá phiên chấm |
| POST | /api/sessions/{id}/errors | Ghi nhận lỗi |
| POST | /api/sessions/{id}/score/deduct | Trừ điểm |
| POST | /api/evidence/snapshot | Upload ảnh minh chứng |
| POST | /api/evidence/video | Upload video minh chứng |
| GET | /api/evidence/{id} | Lấy đường dẫn minh chứng |
