import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  MarchTypeCreate,
  MarchTypeOut,
  MarchTypeUpdate,
} from '../models';

/**
 * Danh mục loại động tác cấu hình trong DB (bảng march_types).
 * Service giữ cache dùng chung: các màn hình lấy option/nhãn từ đây
 * thay vì hard code danh sách như trước.
 */
@Injectable({ providedIn: 'root' })
export class MarchTypeService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/march-types`;
  private loaded = false;

  /** Toàn bộ loại động tác (kể cả ngừng kích hoạt — cần cho nhãn dữ liệu cũ). */
  readonly all = signal<MarchTypeOut[]>([]);
  /** Các loại đang kích hoạt, dùng làm option khi tạo dữ liệu mới. */
  readonly active = computed(() => this.all().filter((m) => m.is_active));
  /** Option {label, value} cho p-selectbutton/p-select. */
  readonly options = computed(() =>
    this.active().map((m) => ({ label: m.label, value: m.code })),
  );
  private readonly labelMap = computed(() =>
    Object.fromEntries(this.all().map((m) => [m.code, m.label])),
  );

  /** Nhãn hiển thị của một mã loại động tác; null/undefined = áp dụng tất cả. */
  label(code: string | null | undefined): string {
    if (!code) return 'Tất cả';
    return this.labelMap()[code] ?? code;
  }

  /** Nạp danh mục một lần cho cả phiên làm việc (gọi ở constructor các màn hình cần). */
  ensureLoaded(): void {
    if (this.loaded) return;
    this.loaded = true;
    this.refresh();
  }

  refresh(): void {
    this.list().subscribe((res) => this.all.set(res));
  }

  list(activeOnly = false): Observable<MarchTypeOut[]> {
    const params = new HttpParams().set('active_only', activeOnly);
    return this.http.get<MarchTypeOut[]>(this.base, { params });
  }

  create(payload: MarchTypeCreate): Observable<MarchTypeOut> {
    return this.http.post<MarchTypeOut>(this.base, payload).pipe(tap(() => this.refresh()));
  }

  update(id: number, payload: MarchTypeUpdate): Observable<MarchTypeOut> {
    return this.http.put<MarchTypeOut>(`${this.base}/${id}`, payload).pipe(tap(() => this.refresh()));
  }

  remove(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`).pipe(tap(() => this.refresh()));
  }
}
