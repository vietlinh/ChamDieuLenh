import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { Button } from 'primeng/button';
import { Tag } from 'primeng/tag';
import { Select } from 'primeng/select';
import { ConfirmationService, MessageService, PrimeTemplate } from 'primeng/api';
import { SessionService } from '../../core/services/session.service';
import { MarchTypeService } from '../../core/services/march-type.service';
import { SessionOut } from '../../core/models';
import {
  PRACTICE_MODE_LABELS,
  SESSION_STATUS_LABELS,
  label,
  scoreSeverity,
  sessionStatusSeverity,
} from '../../shared/labels';

@Component({
  selector: 'app-sessions',
  imports: [DatePipe, DecimalPipe, FormsModule, TableModule, Button, Tag, Select, PrimeTemplate],
  templateUrl: './sessions.html',
  styleUrl: './sessions.scss',
})
export class Sessions {
  private readonly api = inject(SessionService);
  readonly marchTypes = inject(MarchTypeService);
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmationService);
  private readonly messages = inject(MessageService);

  readonly items = signal<SessionOut[]>([]);
  readonly loading = signal(false);
  statusFilter: string | null = null;

  readonly statusOptions = [
    { label: 'Tất cả trạng thái', value: null },
    { label: 'Đang chấm', value: 'running' },
    { label: 'Đạt', value: 'passed' },
    { label: 'Không đạt', value: 'failed' },
    { label: 'Đã hủy', value: 'aborted' },
  ];

  readonly statusSeverity = sessionStatusSeverity;
  readonly scoreSeverity = scoreSeverity;
  readonly statusLabel = (v: string) => label(SESSION_STATUS_LABELS, v);
  readonly marchLabel = (v: string) => this.marchTypes.label(v);
  readonly modeLabel = (v: string) => label(PRACTICE_MODE_LABELS, v);

  constructor() {
    this.marchTypes.ensureLoaded();
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.list(this.statusFilter, 0, 200).subscribe({
      next: (res) => {
        this.items.set(res);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  openResult(s: SessionOut): void {
    this.router.navigate(['/sessions', s.id]);
  }

  remove(s: SessionOut, event: Event): void {
    event.stopPropagation();
    this.confirm.confirm({
      header: 'Xác nhận xoá',
      message: `Xoá phiên chấm của "${s.candidate_name}" (${s.candidate_code})?`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Xoá',
      rejectLabel: 'Huỷ',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => {
        this.api.remove(s.id).subscribe(() => {
          this.messages.add({
            severity: 'success',
            summary: 'Đã xoá',
            detail: 'Đã xoá phiên chấm.',
          });
          this.load();
        });
      },
    });
  }
}
