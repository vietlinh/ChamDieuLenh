import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { DatePipe, DecimalPipe } from '@angular/common';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { TableModule } from 'primeng/table';
import { Button } from 'primeng/button';
import { Tag } from 'primeng/tag';
import { Card } from 'primeng/card';
import { Knob } from 'primeng/knob';
import { FormsModule } from '@angular/forms';
import { ProgressSpinner } from 'primeng/progressspinner';
import { Dialog } from 'primeng/dialog';
import { MessageService, PrimeTemplate } from 'primeng/api';
import { SessionService } from '../../core/services/session.service';
import { EvidenceService } from '../../core/services/evidence.service';
import { MarchTypeService } from '../../core/services/march-type.service';
import { ErrorRecordOut, SessionResultOut } from '../../core/models';
import {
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
    Dialog,
    PrimeTemplate,
  ],
  templateUrl: './session-result.html',
  styleUrl: './session-result.scss',
})
export class SessionResult {
  private readonly api = inject(SessionService);
  private readonly evidenceApi = inject(EvidenceService);
  readonly marchTypes = inject(MarchTypeService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly messages = inject(MessageService);
  private readonly router = inject(Router);

  /** Route param :id (bind tự động qua withComponentInputBinding) */
  readonly id = input.required<string>();

  readonly data = signal<SessionResultOut | null>(null);
  readonly loading = signal(true);

  // ----- Viewer minh chứng (UC-15) -----
  readonly viewerVisible = signal(false);
  readonly viewerType = signal<'image' | 'video'>('image');
  readonly viewerUrl = signal<SafeUrl | null>(null);
  readonly viewerLoading = signal(false);
  private viewerObjectUrl: string | null = null;

  readonly score = computed(() => this.data()?.score?.value ?? null);
  readonly scoreSev = computed(() => scoreSeverity(this.score()));
  /** Chỉ lỗi đã chốt ở khâu review; mốc bị bỏ qua không phải lỗi của thí sinh. */
  readonly countedErrors = computed(
    () => this.data()?.errors.filter((e) => e.status === 'confirmed') ?? [],
  );
  readonly skippedCount = computed(
    () => this.data()?.errors.filter((e) => e.status !== 'confirmed').length ?? 0,
  );
  readonly totalDeducted = computed(() =>
    this.countedErrors().reduce((sum, e) => sum + e.deduction, 0),
  );

  /** Giây trong video bài thi → mm:ss, để đối chiếu nhanh với bản ghi. */
  readonly clock = (seconds: number | null): string => {
    if (seconds == null) return '—';
    const s = Math.max(0, Math.floor(seconds));
    const mins = Math.floor(s / 60);
    return `${String(mins).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  };

  readonly statusSeverity = sessionStatusSeverity;
  readonly statusLabel = (v: string) => label(SESSION_STATUS_LABELS, v);
  readonly marchLabel = (v: string) => this.marchTypes.label(v);
  readonly modeLabel = (v: string) => label(PRACTICE_MODE_LABELS, v);
  readonly strictLabel = (v: string) => label(STRICTNESS_LABELS, v);

  constructor() {
    this.marchTypes.ensureLoaded();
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

  /** Mở ảnh snapshot minh chứng của một lỗi (camera trái — có bản ghi DB). */
  openEvidence(e: ErrorRecordOut, type: 'image' | 'video'): void {
    if (type === 'image' && e.snapshot_id) {
      this.showEvidence('image', this.evidenceApi.fetchSnapshotFile(e.snapshot_id));
    } else if (type === 'video' && e.video_id) {
      this.showEvidence('video', this.evidenceApi.fetchVideoFile(e.video_id));
    }
  }

  /**
   * Mở ảnh minh chứng từ camera phải. File này không có bản ghi DB riêng (chỉ lưu
   * cạnh ảnh chính) nên chỉ thử tải khi lỗi đã có ảnh chính — nếu phiên đó chỉ
   * dùng 1 camera, request sẽ 404 và hiện thông báo tương ứng.
   */
  openEvidenceSecondary(e: ErrorRecordOut): void {
    const sessionId = this.data()?.session.id;
    if (!e.has_snapshot || sessionId == null) return;
    this.showEvidence('image', this.evidenceApi.fetchSnapshotSecondaryFile(e.id, sessionId));
  }

  /** Mở video ghi hình toàn bộ phiên thi — camera trái. */
  openSessionVideo(): void {
    const d = this.data();
    if (!d?.video) return;
    this.showEvidence('video', this.api.fetchSessionVideoFile(d.session.id));
  }

  /** Mở video ghi hình toàn bộ phiên thi — camera phải (không có bản ghi DB riêng). */
  openSessionVideoSecondary(): void {
    const d = this.data();
    if (!d?.video) return;
    this.showEvidence('video', this.api.fetchSessionVideoSecondaryFile(d.session.id));
  }

  private showEvidence(type: 'image' | 'video', fetcher: ReturnType<EvidenceService['fetchSnapshotFile']>): void {
    this.viewerLoading.set(true);
    this.viewerType.set(type);
    this.viewerVisible.set(true);
    fetcher.subscribe({
      next: (blob) => {
        this.revokeViewerUrl();
        this.viewerObjectUrl = URL.createObjectURL(blob);
        this.viewerUrl.set(this.sanitizer.bypassSecurityTrustUrl(this.viewerObjectUrl));
        this.viewerLoading.set(false);
      },
      error: () => {
        this.viewerLoading.set(false);
        this.viewerVisible.set(false);
        this.messages.add({
          severity: 'error',
          summary: 'Không mở được minh chứng',
          detail: 'File minh chứng bị thiếu, hỏng, hoặc phiên này chỉ dùng 1 camera.',
        });
      },
    });
  }

  closeViewer(): void {
    this.viewerVisible.set(false);
    this.revokeViewerUrl();
    this.viewerUrl.set(null);
  }

  private revokeViewerUrl(): void {
    if (this.viewerObjectUrl) {
      URL.revokeObjectURL(this.viewerObjectUrl);
      this.viewerObjectUrl = null;
    }
  }

  trackError(_: number, e: ErrorRecordOut): number {
    return e.id;
  }

  back(): void {
    this.router.navigate(['/sessions']);
  }

  ngOnDestroy(): void {
    this.revokeViewerUrl();
  }
}
