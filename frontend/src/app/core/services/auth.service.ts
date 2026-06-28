import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AuthSession,
  ChangePasswordRequest,
  LoginRequest,
  RegisterRequest,
  ResetPasswordRequest,
  TokenResponse,
  UserOut,
  UserRole,
} from '../models';

const STORAGE_KEY = 'cdl_auth';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly base = `${environment.apiBaseUrl}/auth`;

  /** Trạng thái phiên đăng nhập (signal) */
  private readonly _session = signal<AuthSession | null>(this.restore());

  readonly session = this._session.asReadonly();
  readonly isAuthenticated = computed(() => {
    const s = this._session();
    return !!s && s.expiresAt > Date.now();
  });
  readonly username = computed(() => this._session()?.username ?? '');
  readonly role = computed<UserRole | null>(() => this._session()?.role ?? null);
  readonly isAdmin = computed(() => this._session()?.role === 'admin');

  get token(): string | null {
    const s = this._session();
    if (!s) return null;
    return s.expiresAt > Date.now() ? s.accessToken : null;
  }

  login(payload: LoginRequest): Observable<TokenResponse> {
    return this.http.post<TokenResponse>(`${this.base}/login`, payload).pipe(
      tap((res) => {
        const session: AuthSession = {
          accessToken: res.access_token,
          username: res.username,
          role: res.role,
          expiresAt: Date.now() + res.expires_in * 1000,
        };
        this.persist(session);
        this._session.set(session);
      }),
    );
  }

  register(payload: RegisterRequest): Observable<UserOut> {
    return this.http.post<UserOut>(`${this.base}/register`, payload);
  }

  changePassword(payload: ChangePasswordRequest): Observable<void> {
    return this.http.put<void>(`${this.base}/change-password`, payload);
  }

  resetPassword(payload: ResetPasswordRequest): Observable<void> {
    return this.http.post<void>(`${this.base}/reset-password`, payload);
  }

  logout(callApi = true): void {
    if (callApi && this.token) {
      // Best-effort: blacklist token phía server, bỏ qua lỗi
      this.http.post(`${this.base}/logout`, {}).subscribe({
        error: () => {},
      });
    }
    this.clear();
    this._session.set(null);
    this.router.navigate(['/login']);
  }

  // ----- persistence -----
  private persist(session: AuthSession): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  }

  private clear(): void {
    localStorage.removeItem(STORAGE_KEY);
  }

  private restore(): AuthSession | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as AuthSession;
      if (!parsed.accessToken || parsed.expiresAt <= Date.now()) {
        localStorage.removeItem(STORAGE_KEY);
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }
}
