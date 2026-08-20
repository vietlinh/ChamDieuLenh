import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { DatePipe, DecimalPipe } from '@angular/common';
import { forkJoin } from 'rxjs';
import { Card } from 'primeng/card';
import { TableModule } from 'primeng/table';
import { Tag } from 'primeng/tag';
import { Button } from 'primeng/button';
import { Skeleton } from 'primeng/skeleton';
import { PrimeTemplate } from 'primeng/api';
import { CandidateService } from '../../core/services/candidate.service';
import { SessionService } from '../../core/services/session.service';
import { MarchTypeService } from '../../core/services/march-type.service';
import { SessionOut } from '../../core/models';
import {
  SESSION_STATUS_LABELS,
  label,
  scoreSeverity,
  sessionStatusSeverity,
} from '../../shared/labels';

@Component({
  selector: 'app-dashboard',
  imports: [DatePipe, DecimalPipe, Card, TableModule, Tag, Button, Skeleton, PrimeTemplate],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {
  private readonly candidateApi = inject(CandidateService);
  private readonly sessionApi = inject(SessionService);
  readonly marchTypes = inject(MarchTypeService);
  private readonly router = inject(Router);

  readonly loading = signal(true);
  readonly totalCandidates = signal(0);
  readonly sessions = signal<SessionOut[]>([]);

  readonly runningCount = computed(
    () => this.sessions().filter((s) => s.status === 'running').length,
  );
  readonly completedCount = computed(
    () => this.sessions().filter((s) => s.status === 'passed').length,
  );
  readonly failedCount = computed(
    () => this.sessions().filter((s) => s.status === 'failed').length,
  );
  readonly recentSessions = computed(() => this.sessions().slice(0, 8));

  readonly statusSeverity = sessionStatusSeverity;
  readonly scoreSeverity = scoreSeverity;
  readonly marchLabel = (v: string) => this.marchTypes.label(v);
  readonly statusLabel = (v: string) => label(SESSION_STATUS_LABELS, v);

  constructor() {
    this.marchTypes.ensureLoaded();
    this.load();
  }

  load(): void {
    this.loading.set(true);
    forkJoin({
      candidates: this.candidateApi.list(undefined, 0, 1),
      sessions: this.sessionApi.list(null, 0, 200),
    }).subscribe({
      next: ({ candidates, sessions }) => {
        this.totalCandidates.set(candidates.total);
        this.sessions.set(sessions);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  goScoring(): void {
    this.router.navigate(['/scoring']);
  }

  openResult(s: SessionOut): void {
    this.router.navigate(['/sessions', s.id]);
  }
}
