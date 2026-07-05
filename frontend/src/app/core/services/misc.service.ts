import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  FeedbackCreate,
  FeedbackOut,
  LogEntryOut,
  SearchHistoryOut,
} from '../models';

@Injectable({ providedIn: 'root' })
export class MiscService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiBaseUrl;

  // ----- UC-18: lịch sử tìm kiếm -----
  searchHistory(screen?: string): Observable<SearchHistoryOut[]> {
    let params = new HttpParams();
    if (screen) params = params.set('screen', screen);
    return this.http.get<SearchHistoryOut[]>(`${this.api}/search/history`, { params });
  }

  saveKeyword(keyword: string, screenContext: string): Observable<SearchHistoryOut> {
    return this.http.post<SearchHistoryOut>(`${this.api}/search/history`, {
      keyword,
      screen_context: screenContext,
    });
  }

  deleteKeyword(historyId: number): Observable<void> {
    return this.http.delete<void>(`${this.api}/search/history/${historyId}`);
  }

  clearHistory(screen?: string): Observable<void> {
    let params = new HttpParams();
    if (screen) params = params.set('screen', screen);
    return this.http.delete<void>(`${this.api}/search/history`, { params });
  }

  // ----- UC-24: phản hồi -----
  submitFeedback(payload: FeedbackCreate): Observable<FeedbackOut> {
    return this.http.post<FeedbackOut>(`${this.api}/feedback`, payload);
  }

  listFeedbacks(skip = 0, limit = 50): Observable<FeedbackOut[]> {
    const params = new HttpParams().set('skip', skip).set('limit', limit);
    return this.http.get<FeedbackOut[]>(`${this.api}/feedback`, { params });
  }

  // ----- UC-23: log vận hành -----
  listLogs(level?: string | null, source?: string | null, skip = 0, limit = 100): Observable<LogEntryOut[]> {
    let params = new HttpParams().set('skip', skip).set('limit', limit);
    if (level) params = params.set('level', level);
    if (source) params = params.set('source', source);
    return this.http.get<LogEntryOut[]>(`${this.api}/logs`, { params });
  }

  // ----- UC-21: xuất dữ liệu -----
  exportData(scope: 'candidates' | 'sessions' | 'criteria' | 'logs'): Observable<Blob> {
    const params = new HttpParams().set('scope', scope);
    return this.http.get(`${this.api}/export`, { params, responseType: 'blob' });
  }
}
