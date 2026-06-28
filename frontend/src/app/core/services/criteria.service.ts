import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CriteriaCreate,
  CriteriaOut,
  CriteriaPhase,
  CriteriaUpdate,
} from '../models';

@Injectable({ providedIn: 'root' })
export class CriteriaService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/barem/criteria`;

  list(
    phase?: CriteriaPhase | null,
    marchType?: 'march' | 'attention' | null,
    activeOnly = true,
  ): Observable<CriteriaOut[]> {
    let params = new HttpParams().set('active_only', activeOnly);
    if (phase) params = params.set('phase', phase);
    if (marchType) params = params.set('march_type', marchType);
    return this.http.get<CriteriaOut[]>(this.base, { params });
  }

  create(payload: CriteriaCreate): Observable<CriteriaOut> {
    return this.http.post<CriteriaOut>(this.base, payload);
  }

  update(id: number, payload: CriteriaUpdate): Observable<CriteriaOut> {
    return this.http.put<CriteriaOut>(`${this.base}/${id}`, payload);
  }

  remove(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}
