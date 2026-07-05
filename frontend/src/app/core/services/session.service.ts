import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ErrorRecordCreate,
  ErrorRecordOut,
  ScoreDeductRequest,
  ScoreOut,
  SessionCreate,
  SessionOut,
  SessionResultOut,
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

  advancePhase(sessionId: number): Observable<SessionOut> {
    return this.http.post<SessionOut>(`${this.base}/${sessionId}/phase/advance`, {});
  }

  complete(sessionId: number): Observable<SessionOut> {
    return this.http.post<SessionOut>(`${this.base}/${sessionId}/complete`, {});
  }

  abort(sessionId: number): Observable<SessionOut> {
    return this.http.post<SessionOut>(`${this.base}/${sessionId}/abort`, {});
  }

  addError(sessionId: number, payload: ErrorRecordCreate): Observable<ErrorRecordOut> {
    return this.http.post<ErrorRecordOut>(`${this.base}/${sessionId}/errors`, payload);
  }

  deductScore(sessionId: number, payload: ScoreDeductRequest): Observable<ScoreOut> {
    return this.http.post<ScoreOut>(`${this.base}/${sessionId}/score/deduct`, payload);
  }
}
