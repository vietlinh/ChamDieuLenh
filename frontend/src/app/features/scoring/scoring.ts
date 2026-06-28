import {
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe, DecimalPipe } from '@angular/common';
import { Router } from '@angular/router';
import { Button } from 'primeng/button';
import { Select } from 'primeng/select';
import { SelectButton } from 'primeng/selectbutton';
import { InputText } from 'primeng/inputtext';
import { InputNumber } from 'primeng/inputnumber';
import { Tag } from 'primeng/tag';
import { Card } from 'primeng/card';
import { Knob } from 'primeng/knob';
import { Divider } from 'primeng/divider';
import { ConfirmationService, MessageService } from 'primeng/api';
import { CandidateService } from '../../core/services/candidate.service';
import { CriteriaService } from '../../core/services/criteria.service';
import { SessionService } from '../../core/services/session.service';
import { EvidenceService } from '../../core/services/evidence.service';
import {
  CandidateOut,
  CriteriaOut,
  ErrorPhase,
  ErrorRecordOut,
  PracticeMode,
  SessionMarchType,
  SessionOut,
  Strictness,
} from '../../core/models';
import {
  MARCH_TYPE_LABELS,
  PRACTICE_MODE_LABELS,
  STRICTNESS_LABELS,
  label,
  scoreSeverity,
} from '../../shared/labels';

type Stage = 'setup' | 'active';

@Component({
  selector: 'app-scoring',
  imports: [
    FormsModule,
    DatePipe,
    DecimalPipe,
    Button,
    Select,
    SelectButton,
    InputText,
    InputNumber,
    Tag,
    Card,
    Knob,
    Divider,
  ],
  templateUrl: './scoring.html',
  styleUrl: './scoring.scss',
})
export class Scoring {
  private readonly candidateApi = inject(CandidateService);
  private readonly criteriaApi = inject(CriteriaService);
  private readonly sessionApi = inject(SessionService);
  private readonly evidenceApi = inject(EvidenceService);
  private readonly messages = inject(MessageService);
  private readonly confirm = inject(ConfirmationService);
  private readonly router = inject(Router);

  private readonly videoEl =
    viewChild<ElementRef<HTMLVideoElement>>('videoRef');

  readonly stage = signal<Stage>('setup');

  // ----- Setup state -----
  readonly candidates = signal<CandidateOut[]>([]);
  readonly candidateLoading = signal(false);
  selectedCandidateId: number | null = null;
  practiceMode: PracticeMode = 'exam';
  marchType: SessionMarchType = 'march';
  strictness: Strictness = 'normal';
  readonly creating = signal(false);

  readonly practiceModeOptions = [
    { label: 'Thi (tính điểm)', value: 'exam' as PracticeMode },
    { label: 'Luyện tập', value: 'practice' as PracticeMode },
  ];
  readonly marchTypeOptions = [
    { label: 'Đi đều', value: 'march' as SessionMarchType },
    { label: 'Nghiêm / Nghỉ', value: 'attention' as SessionMarchType },
  ];
  readonly strictnessOptions = [
    { label: 'Dễ', value: 'easy' as Strictness },
    { label: 'Bình thường', value: 'normal' as Strictness },
    { label: 'Nghiêm ngặt', value: 'strict' as Strictness },
  ];

  // ----- Active state -----
  readonly session = signal<SessionOut | null>(null);
  readonly criteria = signal<CriteriaOut[]>([]);
  readonly errors = signal<ErrorRecordOut[]>([]);
  readonly currentScore = signal<number>(100);
  readonly isFailed = signal(false);
  readonly currentPhase = signal<ErrorPhase>('local');
  readonly savingError = signal(false);

  // camera
  readonly cameraOn = signal(false);
  private stream: MediaStream | null = null;

  // form ghi lỗi
  selectedCriterionId: number | null = null;
  deduction = 1;
  detail = '';

  readonly phaseOptions = [
    { label: 'Cục bộ (từng động tác)', value: 'local' as ErrorPhase },
    { label: 'Tổng thể (toàn bài)', value: 'global' as ErrorPhase },
  ];

  readonly isExam = computed(() => this.session()?.practice_mode === 'exam');
  readonly phaseCriteria = computed(() =>
    this.criteria().filter((c) => c.phase === this.currentPhase()),
  );
  readonly totalDeducted = computed(() =>
    this.errors().reduce((sum, e) => sum + e.deduction, 0),
  );
  readonly scoreSev = computed(() => scoreSeverity(this.currentScore()));

  readonly modeLabel = (v: string) => label(PRACTICE_MODE_LABELS, v);
  readonly marchLabel = (v: string) => label(MARCH_TYPE_LABELS, v);
  readonly strictLabel = (v: string) => label(STRICTNESS_LABELS, v);

  constructor() {
    this.loadCandidates();
  }

  loadCandidates(): void {
    this.candidateLoading.set(true);
    this.candidateApi.list(undefined, 0, 200).subscribe({
      next: (res) => {
        this.candidates.set(res.items.filter((c) => c.status === 'active'));
        this.candidateLoading.set(false);
      },
      error: () => this.candidateLoading.set(false),
    });
  }

  startSession(): void {
    if (!this.selectedCandidateId) {
      this.messages.add({
        severity: 'warn',
        summary: 'Thiếu thông tin',
        detail: 'Vui lòng chọn thí sinh.',
      });
      return;
    }
    this.creating.set(true);
    this.sessionApi
      .create({
        candidate_id: this.selectedCandidateId,
        practice_mode: this.practiceMode,
        march_type: this.marchType,
        strictness: this.strictness,
      })
      .subscribe({
        next: (s) => {
          this.session.set(s);
          this.currentScore.set(s.score ?? 100);
          this.isFailed.set(false);
          this.errors.set([]);
          this.currentPhase.set('local');
          this.loadCriteria(s.march_type);
          this.stage.set('active');
          this.creating.set(false);
        },
        error: () => this.creating.set(false),
      });
  }

  loadCriteria(marchType: SessionMarchType): void {
    this.criteriaApi.list(null, marchType, true).subscribe((res) => {
      this.criteria.set(res);
    });
  }

  onCriterionChange(id: number | null): void {
    const c = this.criteria().find((x) => x.id === id);
    if (c) {
      this.deduction = c.weight;
    }
  }

  recordError(): void {
    const sess = this.session();
    const crit = this.criteria().find((c) => c.id === this.selectedCriterionId);
    if (!sess || !crit) {
      this.messages.add({
        severity: 'warn',
        summary: 'Thiếu thông tin',
        detail: 'Chọn tiêu chí lỗi trước khi ghi nhận.',
      });
      return;
    }
    this.savingError.set(true);
    this.sessionApi
      .addError(sess.id, {
        criterion_id: crit.id,
        phase: this.currentPhase(),
        category: crit.category,
        detail: this.detail || null,
        deduction: this.deduction,
      })
      .subscribe({
        next: (err) => {
          this.errors.update((list) => [err, ...list]);
          if (this.isExam()) {
            this.applyDeduction(sess.id, err.id, this.deduction);
          } else {
            this.afterError();
          }
        },
        error: () => this.savingError.set(false),
      });
  }

  private applyDeduction(
    sessionId: number,
    errorRecordId: number,
    amount: number,
  ): void {
    this.sessionApi
      .deductScore(sessionId, { error_record_id: errorRecordId, amount })
      .subscribe({
        next: (score) => {
          this.currentScore.set(score.value);
          this.isFailed.set(score.is_failed);
          if (score.is_failed) {
            this.session.update((s) => (s ? { ...s, status: 'failed' } : s));
            this.messages.add({
              severity: 'error',
              summary: 'Không đạt',
              detail: 'Điểm dưới 50 — thí sinh không đạt.',
              life: 6000,
            });
          }
          this.afterError();
        },
        error: () => this.savingError.set(false),
      });
  }

  private afterError(): void {
    this.savingError.set(false);
    this.detail = '';
    this.selectedCriterionId = null;
    this.messages.add({
      severity: 'success',
      summary: 'Đã ghi nhận',
      detail: 'Lỗi đã được ghi vào phiên chấm.',
    });
  }

  switchPhase(phase: ErrorPhase): void {
    this.currentPhase.set(phase);
    this.selectedCriterionId = null;
  }

  // ----- Camera -----
  async toggleCamera(): Promise<void> {
    if (this.cameraOn()) {
      this.stopCamera();
      return;
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720 },
        audio: false,
      });
      const el = this.videoEl()?.nativeElement;
      if (el) {
        el.srcObject = this.stream;
        await el.play();
      }
      this.cameraOn.set(true);
    } catch {
      this.messages.add({
        severity: 'warn',
        summary: 'Không mở được camera',
        detail: 'Trình duyệt từ chối hoặc không có thiết bị camera.',
      });
    }
  }

  private stopCamera(): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    const el = this.videoEl()?.nativeElement;
    if (el) el.srcObject = null;
    this.cameraOn.set(false);
  }

  /** Chụp khung hình hiện tại làm minh chứng cho lỗi mới nhất. */
  captureSnapshot(): void {
    const sess = this.session();
    const lastError = this.errors()[0];
    const el = this.videoEl()?.nativeElement;
    if (!sess || !lastError) {
      this.messages.add({
        severity: 'warn',
        summary: 'Chưa có lỗi',
        detail: 'Ghi nhận lỗi trước, rồi mới chụp minh chứng.',
      });
      return;
    }
    if (!el || !this.cameraOn()) {
      this.messages.add({
        severity: 'warn',
        summary: 'Camera tắt',
        detail: 'Bật camera để chụp minh chứng.',
      });
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = el.videoWidth || 1280;
    canvas.height = el.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(el, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) return;
      this.evidenceApi
        .uploadSnapshot(lastError.id, sess.id, blob)
        .subscribe(() => {
          this.errors.update((list) =>
            list.map((e) =>
              e.id === lastError.id ? { ...e, has_snapshot: true } : e,
            ),
          );
          this.messages.add({
            severity: 'success',
            summary: 'Đã lưu minh chứng',
            detail: 'Ảnh chụp đã gắn vào lỗi mới nhất.',
          });
        });
    }, 'image/png');
  }

  finishSession(): void {
    const sess = this.session();
    if (!sess) return;
    this.confirm.confirm({
      header: 'Kết thúc phiên chấm',
      message: 'Bạn muốn kết thúc và xem kết quả phiên chấm này?',
      icon: 'pi pi-flag',
      acceptLabel: 'Xem kết quả',
      rejectLabel: 'Ở lại',
      accept: () => {
        this.stopCamera();
        this.router.navigate(['/sessions', sess.id]);
      },
    });
  }

  resetToSetup(): void {
    this.stopCamera();
    this.session.set(null);
    this.errors.set([]);
    this.stage.set('setup');
  }

  ngOnDestroy(): void {
    this.stopCamera();
  }
}
