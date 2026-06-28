import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/login').then((m) => m.Login),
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
    ],
  },
  { path: '**', redirectTo: '' },
];
