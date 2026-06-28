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

Hệ thống dùng JWT (Bearer token). Tạo tài khoản qua API `POST /api/auth/register`
hoặc dùng tài khoản đã có, rồi đăng nhập tại màn hình `/login`. Token được lưu ở
`localStorage` và tự đính kèm vào mọi request qua HTTP interceptor.

## Cấu trúc

```
src/app/
├── app.config.ts            # providers: HttpClient + interceptors, PrimeNG/Aura, zoneless, router
├── app.routes.ts            # route lazy-load + auth guard
├── app.ts                   # root: <p-toast> + <p-confirmdialog> + <router-outlet>
├── core/
│   ├── models/              # interface khớp schema Pydantic backend
│   ├── services/            # AuthService (signal) + Candidate/Criteria/Session/Evidence API
│   ├── interceptors/        # auth (gắn token) + error (toast + auto-logout 401)
│   └── guards/              # authGuard / guestGuard
├── layout/
│   └── main-layout.*        # sidebar + topbar + menu user + dialog đổi mật khẩu
├── shared/
│   └── labels.ts            # dịch enum sang tiếng Việt + severity helper
└── features/
    ├── auth/login.*         # đăng nhập
    ├── dashboard/           # thẻ thống kê + phiên gần đây
    ├── candidates/          # CRUD thí sinh + import Excel (preview/confirm)
    ├── barem/               # CRUD tiêu chí + lọc giai đoạn/động tác
    ├── scoring/             # phiên chấm: camera webcam + ghi lỗi + trừ điểm
    └── sessions/            # lịch sử + trang kết quả chi tiết (minh chứng)
```

## Ghi chú nghiệp vụ

- **Chế độ Thi (exam):** phiên bắt đầu 100 điểm, mỗi lỗi được ghi nhận sẽ tự gọi
  API trừ điểm theo trọng số barem; điểm < 50 → phiên `failed` (không đạt).
- **Chế độ Luyện tập (practice):** chỉ ghi nhận lỗi, không tính điểm.
- **Giai đoạn lỗi:** `local` (từng động tác) và `global` (toàn bài).
- **Camera/AI:** trang Chấm điểm có khung camera dùng `getUserMedia` để quan sát
  và chụp ảnh minh chứng (canvas → upload). Khung đã sẵn sàng để **tích hợp module
  AI nhận diện động tác** sau này (badge "AI: chưa kết nối").

## Đặc điểm kỹ thuật

- **Signals** cho toàn bộ state UI.
- **Zoneless** change detection — Angular 21 không kèm zone.js.
- **Standalone components** + lazy `loadComponent` cho từng route.
- Phân trang **server-side** (lazy table) cho danh sách thí sinh.
