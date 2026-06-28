import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { MessageService } from 'primeng/api';
import { AuthService } from '../services/auth.service';

/** Xử lý lỗi tập trung: hiện toast + đăng xuất khi 401. */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const messages = inject(MessageService);
  const auth = inject(AuthService);

  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      let summary = 'Lỗi';
      let detail = 'Đã có lỗi xảy ra, vui lòng thử lại.';

      if (err.status === 0) {
        summary = 'Mất kết nối';
        detail = 'Không kết nối được tới máy chủ. Kiểm tra backend đang chạy?';
      } else if (err.status === 401) {
        summary = 'Phiên hết hạn';
        detail = 'Vui lòng đăng nhập lại.';
        // Tránh logout vòng lặp khi đang ở màn login
        if (!req.url.includes('/auth/login')) {
          auth.logout(false);
        }
      } else if (err.status === 403) {
        summary = 'Không có quyền';
        detail = 'Bạn không có quyền thực hiện thao tác này.';
      } else if (err.status === 404) {
        summary = 'Không tìm thấy';
        detail = extractDetail(err) ?? 'Tài nguyên không tồn tại.';
      } else if (err.status === 422) {
        summary = 'Dữ liệu không hợp lệ';
        detail = extractDetail(err) ?? detail;
      } else {
        detail = extractDetail(err) ?? detail;
      }

      messages.add({ severity: 'error', summary, detail, life: 5000 });
      return throwError(() => err);
    }),
  );
};

function extractDetail(err: HttpErrorResponse): string | null {
  const body = err.error;
  if (!body) return null;
  if (typeof body === 'string') return body;
  if (typeof body.detail === 'string') return body.detail;
  if (Array.isArray(body.detail)) {
    // Lỗi validation của FastAPI
    return body.detail
      .map((d: { loc?: string[]; msg?: string }) => {
        const field = d.loc?.slice(1).join('.') ?? '';
        return field ? `${field}: ${d.msg}` : d.msg;
      })
      .join('; ');
  }
  return null;
}
