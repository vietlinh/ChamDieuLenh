# Hướng dẫn cài đặt & chạy trên máy local

Hệ thống **Chấm Điều Lệnh** gồm 2 phần chạy song song:

| Thành phần | Công nghệ | Cổng mặc định |
|-----------|-----------|---------------|
| Backend API | FastAPI + SQLAlchemy + MySQL | `8000` |
| Frontend | Angular 21 + PrimeNG 21 | `4200` |

Frontend gọi API qua proxy dev server nên **phải chạy cả hai** thì giao diện mới hoạt động.

---

## 1. Chuẩn bị môi trường

Cài sẵn trên máy:

- **Python 3.11+** — tải tại <https://www.python.org/downloads/> (khi cài nhớ tick *Add Python to PATH*)
- **MySQL 8.0** — bản Server, hoặc dùng XAMPP/Laragon nếu đã có sẵn
- **Node.js 20+** (khuyến nghị 22) — tải tại <https://nodejs.org/>
- **Git** (nếu clone từ repo)

Kiểm tra nhanh trong PowerShell:

```powershell
python --version
node --version
npm --version
mysql --version
```

---

## 2. Lấy mã nguồn

```powershell
git clone <URL-repo> ChamDieuLenh
cd ChamDieuLenh
```

Nếu đã có sẵn thư mục dự án thì chỉ cần `cd` vào thư mục gốc (nơi chứa `run.py`).

---

## 3. Cài đặt Backend

### 3.1. Tạo môi trường ảo (khuyến nghị)

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

> Nếu PowerShell báo chặn script, chạy một lần:
> `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`

### 3.2. Cài thư viện

```powershell
pip install --upgrade pip
pip install -r requirements.txt
```

### 3.3. Tạo database

Đăng nhập MySQL rồi chạy script `create_db.sql`:

```powershell
mysql -u root -p < create_db.sql
```

Hoặc mở MySQL client và gõ:

```sql
CREATE DATABASE IF NOT EXISTS chamdieulenh
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 3.4. Cấu hình `.env`

Tạo (hoặc sửa) file `.env` ở thư mục gốc:

```env
DATABASE_URL=mysql+pymysql://root:matkhau@localhost:3306/chamdieulenh
SECRET_KEY=chuoi-ngau-nhien-toi-thieu-32-ky-tu
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=480
DATA_DIR=./data
RUNTIME_MODE=dev
```

Lưu ý:

- `DATABASE_URL` phải khớp user/password MySQL của máy bạn. Nếu MySQL không đặt mật khẩu cho `root` thì để trống phần sau dấu `:` — `mysql+pymysql://root:@localhost:3306/chamdieulenh`.
- Mật khẩu có ký tự đặc biệt (`@`, `#`, `/`) phải mã hoá URL, ví dụ `@` → `%40`.
- `SECRET_KEY` nên là chuỗi ngẫu nhiên riêng, tối thiểu 32 ký tự. Sinh nhanh:
  `python -c "import secrets; print(secrets.token_urlsafe(48))"`
- `DATA_DIR` là nơi lưu ảnh/video minh chứng (`data/snapshots`, `data/videos`).

### 3.5. Chạy migration tạo bảng

```powershell
python -m alembic upgrade head
```

Alembic đọc chuỗi kết nối từ `.env` (qua `app/config.py`), không dùng giá trị trong `alembic.ini`.

### 3.6. Khởi động API

```powershell
python run.py
```

Hoặc:

```powershell
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Kiểm tra:

- Tài liệu API: <http://localhost:8000/docs>
- Health check: <http://localhost:8000/health> → `{"status":"ok",...}`

---

## 4. Cài đặt Frontend

Mở **terminal thứ hai** (giữ backend đang chạy ở terminal thứ nhất):

```powershell
cd frontend
npm install
npm start
```

Mở trình duyệt: <http://localhost:4200>

Dev server tự proxy `/api/*` và `/data/*` sang `http://127.0.0.1:8000` (cấu hình trong
[frontend/proxy.conf.json](frontend/proxy.conf.json)) nên không cần sửa base URL và không gặp lỗi CORS.

---

## 5. Tạo tài khoản đầu tiên

Hệ thống dùng JWT, chưa có tài khoản mặc định — cần tự đăng ký.

**Cách 1 — qua giao diện:** vào <http://localhost:4200/register>, điền thông tin rồi đăng nhập tại `/login`.
Tài khoản đăng ký theo cách này có quyền `operator`.

**Cách 2 — tạo tài khoản `admin`** (cần cho các mục Loại động tác, Âm thanh, Nhật ký, Xuất Excel).
Gọi API trực tiếp với `role = admin`:

```powershell
curl -X POST http://localhost:8000/api/auth/register `
  -H "Content-Type: application/json" `
  -d '{\"username\":\"admin\",\"password\":\"admin123\",\"role\":\"admin\",\"person\":{\"full_name\":\"Quản trị viên\",\"gender\":\"male\"}}'
```

Hoặc dùng trang <http://localhost:8000/docs> → `POST /api/auth/register` → *Try it out*.

> Quên mật khẩu: dùng `POST /api/auth/reset-password` (xác minh bằng `username` + `full_name` đã đăng ký).

---

## 6. Dữ liệu mẫu

- File `danh_sach_thi_sinh_mau.xlsx` ở thư mục gốc dùng để thử chức năng **Import thí sinh**
  (màn hình *Thí sinh* → Import, hoặc API `POST /api/candidates/import` → `.../import/confirm`).
- Bộ API mẫu: import `ChamDieuLenh_API.postman_collection.json` vào Postman.
- **Loại động tác** và **Barem tiêu chí** cần tạo trước khi chấm điểm (tài khoản admin, màn hình
  *Loại động tác* và *Barem*).

---

## 7. Lưu ý khi chấm điểm qua camera

- Màn hình chấm điểm dùng `getUserMedia` để mở tối đa 2 camera (trái/phải) và ghi hình toàn phiên.
- Trình duyệt chỉ cho phép truy cập camera trên `localhost` hoặc HTTPS — chạy local qua
  `http://localhost:4200` là hợp lệ. Nếu mở bằng địa chỉ IP LAN (`http://192.168.x.x:4200`)
  camera sẽ bị chặn.
- Lần đầu vào trang, trình duyệt sẽ hỏi quyền camera/micro → chọn **Allow**.

---

## 8. Chạy lại ở những lần sau

Mỗi lần khởi động máy, mở 2 terminal:

```powershell
# Terminal 1 – backend
cd d:\Personal-Project\ChamDieuLenh
.\.venv\Scripts\Activate.ps1
python run.py
```

```powershell
# Terminal 2 – frontend
cd d:\Personal-Project\ChamDieuLenh\frontend
npm start
```

Đảm bảo dịch vụ MySQL đang chạy (Services → *MySQL80*, hoặc bật trong XAMPP/Laragon).

---

## 9. Build bản production (tuỳ chọn)

```powershell
cd frontend
npm run build
# Kết quả: frontend/dist/frontend/browser
```

Thư mục build là static file, cần một web server (nginx, IIS…) trỏ tới và forward `/api` sang
backend. Khi đó đặt `RUNTIME_MODE=release` trong `.env` và thêm origin của web server vào danh sách
`allow_origins` trong [app/main.py](app/main.py) (mặc định chỉ cho phép `localhost`, `localhost:80`,
`localhost:4200`).

---

## 10. Xử lý lỗi thường gặp

| Lỗi | Nguyên nhân & cách khắc phục |
|-----|------------------------------|
| `Can't connect to MySQL server` | Dịch vụ MySQL chưa chạy, hoặc sai port trong `DATABASE_URL`. |
| `Access denied for user 'root'@'localhost'` | Sai user/mật khẩu trong `.env`; mật khẩu có ký tự đặc biệt phải mã hoá URL. |
| `Unknown database 'chamdieulenh'` | Chưa chạy `create_db.sql` ở bước 3.3. |
| `ModuleNotFoundError: No module named 'app'` | Đang chạy lệnh ngoài thư mục gốc — `cd` về nơi có `run.py`. |
| `Table ... doesn't exist` | Chưa chạy `python -m alembic upgrade head`. |
| `[Errno 10048] address already in use` | Cổng 8000/4200 đang bị chiếm. Đổi cổng: `uvicorn app.main:app --port 8001` hoặc `npm start -- --port 4300` (đổi cổng frontend nhớ sửa `allow_origins`). |
| Frontend gọi API trả `404` / trắng trang | Backend chưa chạy, hoặc chạy khác cổng 8000 — sửa `target` trong `frontend/proxy.conf.json`. |
| `401 Unauthorized` rồi tự đăng xuất | Token hết hạn (mặc định 480 phút) — đăng nhập lại. |
| Không thấy menu Loại động tác / Âm thanh / Nhật ký | Tài khoản đang dùng là `operator` — cần tài khoản `admin` (bước 5). |
| Camera không mở được | Chưa cấp quyền trình duyệt, đang truy cập qua IP thay vì `localhost`, hoặc camera bị ứng dụng khác chiếm. |
| `npm install` lỗi phiên bản | Node.js dưới 20 — nâng cấp lên Node 20+/22. |
