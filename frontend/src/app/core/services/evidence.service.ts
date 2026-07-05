import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { EvidenceOut, SnapshotUploadResponse, VideoUploadResponse } from '../models';

@Injectable({ providedIn: 'root' })
export class EvidenceService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/evidence`;

  uploadSnapshot(
    errorRecordId: number,
    sessionId: number,
    file: File | Blob,
  ): Observable<SnapshotUploadResponse> {
    const form = new FormData();
    form.append('error_record_id', String(errorRecordId));
    form.append('session_id', String(sessionId));
    form.append('file', file, file instanceof File ? file.name : 'snapshot.png');
    return this.http.post<SnapshotUploadResponse>(`${this.base}/snapshot`, form);
  }

  uploadVideo(
    errorRecordId: number,
    sessionId: number,
    startOffset: number,
    endOffset: number,
    file: File | Blob,
  ): Observable<VideoUploadResponse> {
    const form = new FormData();
    form.append('error_record_id', String(errorRecordId));
    form.append('session_id', String(sessionId));
    form.append('start_offset', String(startOffset));
    form.append('end_offset', String(endOffset));
    form.append('file', file, file instanceof File ? file.name : 'clip.webm');
    return this.http.post<VideoUploadResponse>(`${this.base}/video`, form);
  }

  get(evidenceId: number): Observable<EvidenceOut> {
    return this.http.get<EvidenceOut>(`${this.base}/${evidenceId}`);
  }

  /** Tải ảnh minh chứng dạng blob (kèm token qua interceptor). */
  fetchSnapshotFile(snapshotId: number): Observable<Blob> {
    return this.http.get(`${this.base}/snapshot/${snapshotId}/file`, { responseType: 'blob' });
  }

  /** Tải video minh chứng dạng blob (kèm token qua interceptor). */
  fetchVideoFile(videoId: number): Observable<Blob> {
    return this.http.get(`${this.base}/video/${videoId}/file`, { responseType: 'blob' });
  }
}
