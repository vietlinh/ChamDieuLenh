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

## Luồng phiên chấm qua camera

1. **Thiết lập** — chọn thí sinh, chế độ, loại động tác, mức nghiêm ngặt → `POST /api/sessions`.
2. **Quan sát** — bấm nút quay để bắt đầu ghi hình; đồng hồ trên giao diện đếm từ thời điểm này.
   Mỗi lần thấy lỗi, người chấm bấm phím **Space**: hệ thống tạo một *mốc lỗi*
   (`POST /api/sessions/{id}/errors` với `criterion_id = null`, kèm `offset_seconds` và ảnh
   đóng băng khung hình) — chưa chọn tiêu chí, chưa trừ điểm.
3. **Review** — kết thúc bài thi, xem lại bản ghi (bấm mốc để tua đúng khoảnh khắc), gán tiêu chí
   barem cho từng mốc hoặc đánh dấu bỏ qua.
4. **Chốt điểm** — `POST /api/sessions/{id}/review` áp toàn bộ điểm trừ theo barem trong một
   transaction rồi kết thúc phiên (đạt/không đạt theo ngưỡng 50 điểm).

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
├── models/              # SQLAlchemy ORM (19 bảng)
│   ├── user.py          # persons, user_accounts, token_blacklist
│   ├── candidate.py     # candidates, soldiers, officers
│   ├── session.py       # observation_sessions
│   ├── score.py         # scores, score_deduction_logs
│   ├── evidence.py      # error_records, snapshot/video_evidences, session_videos
│   ├── criteria.py      # criteria (barem)
│   ├── march_type.py    # march_types (loại động tác)
│   └── config.py        # audio_tracks, log_entries, search_history, user_feedbacks
├── schemas/             # Pydantic request/response models
├── routers/             # API endpoints
│   ├── auth.py          # /api/auth/*
│   ├── candidates.py    # /api/candidates/*
│   ├── barem.py         # /api/barem/criteria/*
│   ├── march_types.py   # /api/march-types/*   (ghi cần quyền admin)
│   ├── sessions.py      # /api/sessions/*
│   ├── evidence.py      # /api/evidence/*
│   ├── audio.py         # /api/audio/*         (ghi cần quyền admin)
│   └── misc.py          # /api/search, /api/feedback, /api/logs, /api/export
├── services/            # Business logic
└── utils/
    └── excel_importer.py
```

## Danh sách API Endpoints

> Tất cả endpoint (trừ `login`, `register`, `reset-password`, `/health`) yêu cầu Bearer token.
> Các dòng đánh dấu **admin** cần tài khoản `role = admin`.

### Xác thực
| Method | Endpoint | Chức năng |
|--------|----------|-----------|
| POST | /api/auth/register | Đăng ký tài khoản |
| POST | /api/auth/login | Đăng nhập → JWT |
| POST | /api/auth/logout | Đăng xuất (blacklist token) |
| PUT | /api/auth/change-password | Đổi mật khẩu (cần đăng nhập) |
| POST | /api/auth/reset-password | Reset mật khẩu (xác minh username + họ tên) |

### Thí sinh
| Method | Endpoint | Chức năng |
|--------|----------|-----------|
| GET | /api/candidates | Danh sách thí sinh (tìm gần đúng theo tên/mã/đơn vị, phân trang) |
| POST | /api/candidates/import | Preview import Excel |
| POST | /api/candidates/import/confirm | Xác nhận import |
| POST | /api/candidates | Tạo thí sinh mới |
| PUT | /api/candidates/{id} | Cập nhật thí sinh |
| DELETE | /api/candidates/{id} | Xoá mềm thí sinh |

### Barem tiêu chí
| Method | Endpoint | Chức năng |
|--------|----------|-----------|
| GET | /api/barem/criteria | Danh sách barem (lọc theo loại động tác) |
| POST | /api/barem/criteria | Thêm tiêu chí |
| PUT | /api/barem/criteria/{id} | Sửa tiêu chí |
| DELETE | /api/barem/criteria/{id} | Xoá mềm tiêu chí |

### Loại động tác
| Method | Endpoint | Chức năng |
|--------|----------|-----------|
| GET | /api/march-types | Danh sách loại động tác |
| POST | /api/march-types | Thêm loại động tác — **admin** |
| PUT | /api/march-types/{id} | Sửa loại động tác — **admin** |
| DELETE | /api/march-types/{id} | Xoá / ngừng kích hoạt — **admin** |

### Phiên chấm
| Method | Endpoint | Chức năng |
|--------|----------|-----------|
| POST | /api/sessions | Tạo phiên chấm (exam khởi tạo 100 điểm) |
| GET | /api/sessions | Lịch sử phiên chấm (lọc trạng thái, phân trang) |
| GET | /api/sessions/{id}/result | Kết quả đầy đủ (điểm, lỗi, minh chứng, video) |
| DELETE | /api/sessions/{id} | Xoá phiên chấm |
| POST | /api/sessions/{id}/complete | Kết thúc phiên (chốt đạt/không đạt) |
| POST | /api/sessions/{id}/abort | Huỷ phiên đang chấm |
| POST | /api/sessions/{id}/errors | Ghi nhận lỗi hoặc **mốc lỗi** (`criterion_id = null` + `offset_seconds`) |
| POST | /api/sessions/{id}/review | Gán tiêu chí barem cho các mốc lỗi, trừ điểm và kết thúc phiên |
| POST | /api/sessions/{id}/errors/{error_id}/confirm | Xác nhận lỗi → trừ điểm (chế độ thi) |
| POST | /api/sessions/{id}/errors/{error_id}/dismiss | Bỏ qua lỗi (không trừ điểm) |
| POST | /api/sessions/{id}/video | Upload video ghi hình toàn phiên |
| GET | /api/sessions/{id}/video/file | Tải video toàn phiên |

### Minh chứng
| Method | Endpoint | Chức năng |
|--------|----------|-----------|
| POST | /api/evidence/snapshot | Upload ảnh minh chứng cho một lỗi |
| POST | /api/evidence/video | Upload video minh chứng cho một lỗi |
| GET | /api/evidence/snapshot/{id}/file | Tải ảnh minh chứng |
| GET | /api/evidence/video/{id}/file | Tải video minh chứng |
| GET | /api/evidence/{id} | Lấy metadata/đường dẫn minh chứng |

### Âm thanh
| Method | Endpoint | Chức năng |
|--------|----------|-----------|
| GET | /api/audio | Danh sách bản nhạc |
| POST | /api/audio | Upload bản nhạc — **admin** |
| DELETE | /api/audio/{id} | Xoá bản nhạc — **admin** |
| GET | /api/audio/{id}/file | Phát/tải file nhạc |

### Tiện ích
| Method | Endpoint | Chức năng |
|--------|----------|-----------|
| GET | /api/search/history | Lịch sử tìm kiếm theo màn hình |
| POST | /api/search/history | Lưu từ khoá tìm kiếm |
| DELETE | /api/search/history/{id} | Xoá một từ khoá |
| DELETE | /api/search/history | Xoá toàn bộ lịch sử (theo màn hình) |
| POST | /api/feedback | Gửi phản hồi/góp ý |
| GET | /api/feedback | Danh sách phản hồi — **admin** |
| GET | /api/logs | Nhật ký vận hành — **admin** |
| GET | /api/export | Xuất Excel (candidates/sessions/criteria/logs) — **admin** |
| GET | /health | Kiểm tra tình trạng service |
