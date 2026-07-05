import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AudioResolveOut, AudioTrackOut } from '../models';

@Injectable({ providedIn: 'root' })
export class AudioService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/audio`;

  list(): Observable<AudioTrackOut[]> {
    return this.http.get<AudioTrackOut[]>(this.base);
  }

  resolve(marchType: string, phase: string, practiceMode: string): Observable<AudioResolveOut> {
    const params = new HttpParams()
      .set('march_type', marchType)
      .set('phase', phase)
      .set('practice_mode', practiceMode);
    return this.http.get<AudioResolveOut>(`${this.base}/resolve`, { params });
  }

  upload(
    kind: 'command' | 'music',
    marchType: string,
    phase: string,
    practiceMode: string,
    contentKey: string,
    durationSeconds: number,
    file: File,
  ): Observable<AudioTrackOut> {
    const form = new FormData();
    form.append('kind', kind);
    form.append('march_type', marchType);
    form.append('phase', phase);
    form.append('practice_mode', practiceMode);
    form.append('content_key', contentKey);
    form.append('duration_seconds', String(durationSeconds));
    form.append('file', file, file.name);
    return this.http.post<AudioTrackOut>(this.base, form);
  }

  remove(trackId: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${trackId}`);
  }

  /** Tải file âm thanh dạng blob (kèm token qua interceptor) để phát. */
  fetchFile(trackId: number): Observable<Blob> {
    return this.http.get(`${this.base}/${trackId}/file`, { responseType: 'blob' });
  }
}
