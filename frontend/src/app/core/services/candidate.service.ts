import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CandidateCreate,
  CandidateListResponse,
  CandidateOut,
  CandidateUpdate,
  ImportConfirmRequest,
  ImportConfirmResult,
  ImportPreviewResponse,
} from '../models';

@Injectable({ providedIn: 'root' })
export class CandidateService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/candidates`;

  list(search?: string, skip = 0, limit = 50): Observable<CandidateListResponse> {
    let params = new HttpParams().set('skip', skip).set('limit', limit);
    if (search?.trim()) {
      params = params.set('search', search.trim());
    }
    return this.http.get<CandidateListResponse>(this.base, { params });
  }

  create(payload: CandidateCreate): Observable<CandidateOut> {
    return this.http.post<CandidateOut>(this.base, payload);
  }

  update(id: number, payload: CandidateUpdate): Observable<CandidateOut> {
    return this.http.put<CandidateOut>(`${this.base}/${id}`, payload);
  }

  remove(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  importPreview(file: File): Observable<ImportPreviewResponse> {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<ImportPreviewResponse>(`${this.base}/import`, form);
  }

  importConfirm(payload: ImportConfirmRequest): Observable<ImportConfirmResult> {
    return this.http.post<ImportConfirmResult>(`${this.base}/import/confirm`, payload);
  }
}
