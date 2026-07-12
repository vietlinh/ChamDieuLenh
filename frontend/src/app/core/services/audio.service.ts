import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AudioTrackOut } from '../models';

@Injectable({ providedIn: 'root' })
export class AudioService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/audio`;

  list(): Observable<AudioTrackOut[]> {
    return this.http.get<AudioTrackOut[]>(this.base);
  }

  upload(
    name: string,
    note: string,
    durationSeconds: number,
    file: File,
  ): Observable<AudioTrackOut> {
    const form = new FormData();
    form.append('name', name);
    form.append('note', note);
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
