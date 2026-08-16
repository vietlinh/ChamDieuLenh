import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ErrorRecordCreate,
  ErrorRecordResultOut,
  SessionCreate,
  SessionOut,
  SessionResultOut,
  SessionReviewIn,
  SessionVideoOut,
} from '../models';

@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/sessions`;

  create(payload: SessionCreate): Observable<SessionOut> {
    return this.http.post<SessionOut>(this.base, payload);
  }

  list(status?: string | null, skip = 0, limit = 50): Observable<SessionOut[]> {
    let params = new HttpParams().set('skip', skip).set('limit', limit);
    if (status && status !== 'all') params = params.set('status', status);
    return this.http.get<SessionOut[]>(this.base, { params });
  }

  result(sessionId: number): Observable<SessionResultOut> {
    return this.http.get<SessionResultOut>(`${this.base}/${sessionId}/result`);
  }

  remove(sessionId: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${sessionId}`);
  }

  complete(sessionId: number): Observable<SessionOut> {
    return this.http.post<SessionOut>(`${this.base}/${sessionId}/complete`, {});
  }

  abort(sessionId: number): Observable<SessionOut> {
    return this.http.post<SessionOut>(`${this.base}/${sessionId}/abort`, {});
  }

  addError(sessionId: number, payload: ErrorRecordCreate): Observable<ErrorRecordResultOut> {
    return this.http.post<ErrorRecordResultOut>(`${this.base}/${sessionId}/errors`, payload);
  }

  /** Đánh dấu một mốc lỗi tại thời điểm đang quan sát (chưa gán tiêu chí barem). */
  addMarker(sessionId: number, offsetSeconds: number): Observable<ErrorRecordResultOut> {
    return this.addError(sessionId, {
      criterion_id: null,
      offset_seconds: offsetSeconds,
      auto_confirm: false,
    });
  }

  /** Chốt khâu review: gán tiêu chí cho từng mốc lỗi, trừ điểm và kết thúc phiên. */
  review(sessionId: number, payload: SessionReviewIn): Observable<SessionResultOut> {
    return this.http.post<SessionResultOut>(`${this.base}/${sessionId}/review`, payload);
  }

  confirmError(sessionId: number, errorRecordId: number): Observable<ErrorRecordResultOut> {
    return this.http.post<ErrorRecordResultOut>(
      `${this.base}/${sessionId}/errors/${errorRecordId}/confirm`,
      {},
    );
  }

  dismissError(sessionId: number, errorRecordId: number): Observable<ErrorRecordResultOut> {
    return this.http.post<ErrorRecordResultOut>(
      `${this.base}/${sessionId}/errors/${errorRecordId}/dismiss`,
      {},
    );
  }

  /** Upload video ghi hình toàn bộ phiên (gọi khi kết thúc phiên chấm). */
  uploadSessionVideo(
    sessionId: number,
    durationSeconds: number,
    file: Blob,
  ): Observable<SessionVideoOut> {
    const form = new FormData();
    form.append('duration_seconds', String(durationSeconds));
    form.append('file', file, 'session.webm');
    return this.http.post<SessionVideoOut>(`${this.base}/${sessionId}/video`, form);
  }

  /** Tải video bài thi dạng blob (kèm token qua interceptor) để phát lại. */
  fetchSessionVideoFile(sessionId: number): Observable<Blob> {
    return this.http.get(`${this.base}/${sessionId}/video/file`, { responseType: 'blob' });
  }

  /** Upload video toàn phiên từ camera thứ hai — lưu file, không tạo bản ghi DB riêng. */
  uploadSessionVideoSecondary(
    sessionId: number,
    durationSeconds: number,
    file: Blob,
  ): Observable<unknown> {
    const form = new FormData();
    form.append('duration_seconds', String(durationSeconds));
    form.append('file', file, 'session_secondary.webm');
    return this.http.post(`${this.base}/${sessionId}/video/secondary`, form);
  }

  /** Tải video bài thi của camera thứ hai dạng blob. */
  fetchSessionVideoSecondaryFile(sessionId: number): Observable<Blob> {
    return this.http.get(`${this.base}/${sessionId}/video/secondary/file`, { responseType: 'blob' });
  }
}
