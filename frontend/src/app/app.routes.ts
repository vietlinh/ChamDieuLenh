import { Routes } from '@angular/router';
import { adminGuard, authGuard, guestGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/login').then((m) => m.Login),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/register').then((m) => m.Register),
  },
  {
    path: 'reset-password',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/reset-password').then((m) => m.ResetPassword),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./layout/main-layout').then((m) => m.MainLayout),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        title: 'Tổng quan',
        loadComponent: () =>
          import('./features/dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'candidates',
        title: 'Thí sinh',
        loadComponent: () =>
          import('./features/candidates/candidates').then((m) => m.Candidates),
      },
      {
        path: 'barem',
        title: 'Barem tiêu chí',
        loadComponent: () =>
          import('./features/barem/barem').then((m) => m.Barem),
      },
      {
        path: 'march-types',
        title: 'Loại động tác',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/march-types/march-types').then((m) => m.MarchTypes),
      },
      {
        path: 'scoring',
        title: 'Chấm điểm',
        loadComponent: () =>
          import('./features/scoring/scoring').then((m) => m.Scoring),
      },
      {
        path: 'sessions',
        title: 'Lịch sử & Kết quả',
        loadComponent: () =>
          import('./features/sessions/sessions').then((m) => m.Sessions),
      },
      {
        path: 'sessions/:id',
        title: 'Kết quả phiên chấm',
        loadComponent: () =>
          import('./features/sessions/session-result').then(
            (m) => m.SessionResult,
          ),
      },
      {
        path: 'audio',
        title: 'Quản lý âm thanh',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/audio/audio-library').then((m) => m.AudioLibrary),
      },
      {
        path: 'logs',
        title: 'Nhật ký & Xuất dữ liệu',
        canActivate: [adminGuard],
        loadComponent: () => import('./features/logs/logs').then((m) => m.Logs),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
