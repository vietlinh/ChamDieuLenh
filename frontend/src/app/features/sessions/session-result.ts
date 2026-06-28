import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { DatePipe, DecimalPipe } from '@angular/common';
import { TableModule } from 'primeng/table';
import { Button } from 'primeng/button';
import { Tag } from 'primeng/tag';
import { Card } from 'primeng/card';
import { Knob } from 'primeng/knob';
import { FormsModule } from '@angular/forms';
import { ProgressSpinner } from 'primeng/progressspinner';
import { SessionService } from '../../core/services/session.service';
import { ErrorRecordOut, SessionResultOut } from '../../core/models';
import {
  MARCH_TYPE_LABELS,
  PRACTICE_MODE_LABELS,
  SESSION_STATUS_LABELS,
  STRICTNESS_LABELS,
  label,
  scoreSeverity,
  sessionStatusSeverity,
} from '../../shared/labels';

@Component({
  selector: 'app-session-result',
  imports: [
    DatePipe,
    DecimalPipe,
    FormsModule,
    TableModule,
    Button,
    Tag,
    Card,
    Knob,
    ProgressSpinner,
  ],
  templateUrl: './session-result.html',
  styleUrl: './session-result.scss',
})
export class SessionResult {
  private readonly api = inject(SessionService);
  private readonly router = inject(Router);

  /** Route param :id (bind tự động qua withComponentInputBinding) */
  readonly id = input.required<string>();

  readonly data = signal<SessionResultOut | null>(null);
  readonly loading = signal(true);

  readonly score = computed(() => this.data()?.score?.value ?? null);
  readonly scoreSev = computed(() => scoreSeverity(this.score()));
  readonly totalDeducted = computed(() => {
    const d = this.data();
    if (!d) return 0;
    return [...d.local_errors, ...d.global_errors].reduce(
      (sum, e) => sum + e.deduction,
      0,
    );
  });

  readonly statusSeverity = sessionStatusSeverity;
  readonly statusLabel = (v: string) => label(SESSION_STATUS_LABELS, v);
  readonly marchLabel = (v: string) => label(MARCH_TYPE_LABELS, v);
  readonly modeLabel = (v: string) => label(PRACTICE_MODE_LABELS, v);
  readonly strictLabel = (v: string) => label(STRICTNESS_LABELS, v);

  constructor() {
    effect(() => {
      const idNum = Number(this.id());
      if (!Number.isNaN(idNum)) {
        this.fetch(idNum);
      }
    });
  }

  fetch(id: number): void {
    this.loading.set(true);
    this.api.result(id).subscribe({
      next: (res) => {
        this.data.set(res);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  trackError(_: number, e: ErrorRecordOut): number {
    return e.id;
  }

  back(): void {
    this.router.navigate(['/sessions']);
  }
}
