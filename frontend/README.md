# Chấm Điều Lệnh – Frontend

Giao diện web cho hệ thống chấm điểm động tác điều lệnh quân sự.

**Công nghệ:** Angular 21 (standalone, **signals**, **zoneless**) · PrimeNG 21 + @primeuix/themes (Aura) · PrimeIcons · PrimeFlex · RxJS.

## Yêu cầu

- Node.js 20+ (đang dùng 22)
- Backend FastAPI chạy ở `http://localhost:8000` (xem README ở thư mục gốc)

## Cài đặt

```bash
cd frontend
npm install
```

## Chạy môi trường dev

```bash
npm start
# Mở http://localhost:4200
```

Dev server proxy mọi request `/api/*` và `/data/*` sang `http://localhost:8000`
(cấu hình trong [proxy.conf.json](proxy.conf.json)) nên không gặp lỗi CORS và
không cần đổi base URL.

## Build production

```bash
npm run build
# Kết quả trong dist/frontend/browser
```

## Đăng nhập

Hệ thống dùng JWT (Bearer token). Đăng ký tài khoản tại màn hình `/register`
(hoặc API `POST /api/auth/register`), quên mật khẩu thì dùng `/reset-password`,
rồi đăng nhập tại `/login`. Token được lưu ở `localStorage` và tự đính kèm vào
mọi request qua HTTP interceptor.

## Cấu trúc

```
src/app/
├── app.config.ts            # providers: HttpClient + interceptors, PrimeNG/Aura, zoneless, router
├── app.routes.ts            # route lazy-load + guard (auth / guest / admin)
├── app.ts                   # root: <p-toast> + <p-confirmdialog> + <router-outlet>
├── core/
│   ├── models/              # interface khớp schema Pydantic backend
│   ├── services/            # AuthService (signal) + Candidate/Criteria/MarchType/Session/Evidence/Audio/Misc API
│   ├── interceptors/        # auth (gắn token) + error (toast + auto-logout 401)
│   └── guards/              # authGuard / guestGuard / adminGuard
├── layout/
│   └── main-layout.*        # sidebar + topbar + menu user + dialog đổi mật khẩu
├── shared/
│   └── labels.ts            # dịch enum sang tiếng Việt + severity helper
└── features/
    ├── auth/                # login, register, reset-password
    ├── dashboard/           # thẻ thống kê + phiên gần đây
    ├── candidates/          # CRUD thí sinh + import Excel (preview/confirm)
    ├── barem/               # CRUD tiêu chí + lọc theo loại động tác
    ├── march-types/         # CRUD loại động tác (admin)
    ├── scoring/             # phiên chấm: 2 camera + ghi hình toàn phiên + ghi lỗi + trừ điểm
    ├── sessions/            # lịch sử + trang kết quả chi tiết (minh chứng)
    ├── audio/               # thư viện âm thanh đi đều (admin)
    └── logs/                # nhật ký vận hành + xuất Excel (admin)
```

## Ghi chú nghiệp vụ

- **Chế độ Thi (exam):** phiên bắt đầu 100 điểm; mỗi lỗi khi được xác nhận sẽ trừ
  điểm theo trọng số barem (điểm trừ do backend quyết định, client không gửi lên);
  điểm < 50 → phiên `failed` (không đạt).
- **Chế độ Luyện tập (practice):** chỉ ghi nhận lỗi, không tính điểm.
- **Tiêu chí barem:** áp dụng theo **loại động tác** (`march_type`); để trống =
  áp dụng cho mọi loại. Mỗi tiêu chí có trọng số (điểm trừ), nhóm (`category`) và
  tên động tác lỗi (`action`).
- **Camera:** trang Chấm điểm mở tối đa **2 nguồn hình (trái/phải)** qua
  `getUserMedia`, chụp ảnh minh chứng (canvas → upload) và **tự ghi hình toàn bộ
  phiên** để tải lên khi kết thúc.
- **Phân quyền:** tài khoản `admin` mới thấy các mục Loại động tác, Âm thanh,
  Nhật ký & Xuất dữ liệu (bảo vệ bằng `adminGuard`).

## Đặc điểm kỹ thuật

- **Signals** cho toàn bộ state UI.
- **Zoneless** change detection — Angular 21 không kèm zone.js.
- **Standalone components** + lazy `loadComponent` cho từng route.
- Phân trang **server-side** (lazy table) cho danh sách thí sinh.
