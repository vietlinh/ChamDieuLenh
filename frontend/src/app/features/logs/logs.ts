import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { TableModule } from 'primeng/table';
import { Button } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { Tag } from 'primeng/tag';
import { Card } from 'primeng/card';
import { MessageService, PrimeTemplate } from 'primeng/api';
import { MiscService } from '../../core/services/misc.service';
import { FeedbackOut, LogEntryOut } from '../../core/models';
import { Severity } from '../../shared/labels';

type ExportScope = 'candidates' | 'sessions' | 'criteria' | 'logs';

@Component({
  selector: 'app-logs',
  imports: [FormsModule, DatePipe, TableModule, Button, InputText, Select, Tag, Card, PrimeTemplate],
  templateUrl: './logs.html',
  styleUrl: './logs.scss',
})
export class Logs {
  private readonly misc = inject(MiscService);
  private readonly messages = inject(MessageService);

  readonly logs = signal<LogEntryOut[]>([]);
  readonly loading = signal(false);
  levelFilter: string | null = null;
  sourceFilter = '';

  readonly feedbacks = signal<FeedbackOut[]>([]);
  readonly feedbackLoading = signal(false);

  readonly exporting = signal<ExportScope | null>(null);

  readonly levelOptions = [
    { label: 'Tất cả mức', value: null },
    { label: 'DEBUG', value: 'DEBUG' },
    { label: 'INFO', value: 'INFO' },
    { label: 'WARNING', value: 'WARNING' },
    { label: 'ERROR', value: 'ERROR' },
    { label: 'CRITICAL', value: 'CRITICAL' },
  ];

  readonly exportOptions: { label: string; scope: ExportScope; icon: string }[] = [
    { label: 'Thí sinh', scope: 'candidates', icon: 'pi pi-users' },
    { label: 'Kết quả chấm', scope: 'sessions', icon: 'pi pi-history' },
    { label: 'Barem', scope: 'criteria', icon: 'pi pi-sliders-h' },
    { label: 'Log vận hành', scope: 'logs', icon: 'pi pi-database' },
  ];

  constructor() {
    this.load();
    this.loadFeedbacks();
  }

  load(): void {
    this.loading.set(true);
    this.misc.listLogs(this.levelFilter, this.sourceFilter || null, 0, 200).subscribe({
      next: (res) => {
        this.logs.set(res);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  loadFeedbacks(): void {
    this.feedbackLoading.set(true);
    this.misc.listFeedbacks(0, 100).subscribe({
      next: (res) => {
        this.feedbacks.set(res);
        this.feedbackLoading.set(false);
      },
      error: () => this.feedbackLoading.set(false),
    });
  }

  levelSeverity(level: string): Severity {
    switch (level) {
      case 'ERROR':
      case 'CRITICAL':
        return 'danger';
      case 'WARNING':
        return 'warn';
      case 'INFO':
        return 'info';
      default:
        return 'secondary';
    }
  }

  exportScope(scope: ExportScope): void {
    this.exporting.set(scope);
    this.misc.exportData(scope).subscribe({
      next: (blob) => {
        this.exporting.set(null);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `chamdieulenh_${scope}_${new Date().toISOString().slice(0, 10)}.xlsx`;
        a.click();
        URL.revokeObjectURL(url);
        this.messages.add({
          severity: 'success',
          summary: 'Đã xuất dữ liệu',
          detail: 'File Excel đã được tải xuống.',
        });
      },
      error: () => {
        this.exporting.set(null);
        this.messages.add({
          severity: 'error',
          summary: 'Xuất thất bại',
          detail: 'Không xuất được dữ liệu. Thử lại sau.',
        });
      },
    });
  }
}
