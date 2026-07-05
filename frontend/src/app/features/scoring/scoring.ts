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
import { AudioService } from '../../core/services/audio.service';
import {
  AudioResolveOut,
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
type CameraSide = 'left' | 'right';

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
  private readonly audioApi = inject(AudioService);
  private readonly messages = inject(MessageService);
  private readonly confirm = inject(ConfirmationService);
  private readonly router = inject(Router);

  private readonly videoLeftEl =
    viewChild<ElementRef<HTMLVideoElement>>('videoLeftRef');
  private readonly videoRightEl =
    viewChild<ElementRef<HTMLVideoElement>>('videoRightRef');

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
  readonly finishing = signal(false);

  // ----- Camera (2 nguồn trái/phải, UC-11.1) -----
  readonly cameraDevices = signal<MediaDeviceInfo[]>([]);
  leftDeviceId: string | null = null;
  rightDeviceId: string | null = null;
  readonly leftOn = signal(false);
  readonly rightOn = signal(false);
  readonly cameraOn = computed(() => this.leftOn() || this.rightOn());
  private leftStream: MediaStream | null = null;
  private rightStream: MediaStream | null = null;
  captureSource: CameraSide = 'left';
  readonly captureSourceOptions = [
    { label: 'Camera trái', value: 'left' as CameraSide },
    { label: 'Camera phải', value: 'right' as CameraSide },
  ];

  // ----- Quay clip minh chứng (UC-13.1) -----
  readonly recording = signal(false);
  private recorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private sessionStartMs = 0;
  private recordStartMs = 0;

  // ----- Âm thanh: câu lệnh + nhạc (UC-11.3, BR-09) -----
  readonly audioPlaying = signal(false);
  readonly audioTracks = signal<AudioResolveOut | null>(null);
  private audioEl: HTMLAudioElement | null = null;
  private audioUrls: string[] = [];

  // form ghi lỗi
  selectedCriterionId: number | null = null;
  deduction = 1;
  detail = '';

  readonly isExam = computed(() => this.session()?.practice_mode === 'exam');
  readonly phaseCriteria = computed(() =>
    this.criteria().filter((c) => c.phase === this.currentPhase()),
  );
  readonly totalDeducted = computed(() =>
    this.errors().reduce((sum, e) => sum + e.deduction, 0),
  );
  readonly scoreSev = computed(() => scoreSeverity(this.currentScore()));
  readonly latestPhaseError = computed(
    () => this.errors().find((e) => e.phase === this.currentPhase()) ?? null,
  );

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
          this.sessionStartMs = Date.now();
          this.loadCriteria(s.march_type);
          this.resolveAudio(s, 'local');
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
            this.stopAudio();
            this.messages.add({
              severity: 'error',
              summary: 'Không đạt',
              detail: 'Điểm dưới 50 — thí sinh không đạt, phiên chấm kết thúc sớm.',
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

  /** Chuyển pha bắt buộc một chiều: Làm chậm -> Tổng hợp (UC-12 -> UC-13). */
  advanceToGlobal(): void {
    const sess = this.session();
    if (!sess || this.currentPhase() !== 'local') return;
    this.confirm.confirm({
      header: 'Sang phần Tổng hợp',
      message:
        'Kết thúc phần Làm chậm và chuyển sang phần Tổng hợp? Không thể quay lại phần Làm chậm.',
      icon: 'pi pi-forward',
      acceptLabel: 'Chuyển pha',
      rejectLabel: 'Ở lại',
      accept: () => {
        this.sessionApi.advancePhase(sess.id).subscribe({
          next: (updated) => {
            this.session.set(updated);
            this.currentPhase.set('global');
            this.selectedCriterionId = null;
            this.stopAudio();
            this.resolveAudio(updated, 'global');
            this.messages.add({
              severity: 'info',
              summary: 'Phần Tổng hợp',
              detail: 'Đã chuyển sang chấm phần Tổng hợp (minh chứng bằng video).',
            });
          },
        });
      },
    });
  }

  // ----- Camera (2 nguồn) -----
  async toggleCamera(): Promise<void> {
    if (this.cameraOn()) {
      this.stopCameras();
      return;
    }
    try {
      // Xin quyền trước để enumerateDevices trả về nhãn thiết bị đầy đủ.
      const probe = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      probe.getTracks().forEach((t) => t.stop());
      const devices = (await navigator.mediaDevices.enumerateDevices()).filter(
        (d) => d.kind === 'videoinput',
      );
      this.cameraDevices.set(devices);
      if (!this.leftDeviceId && devices[0]) this.leftDeviceId = devices[0].deviceId;
      if (!this.rightDeviceId && devices[1]) this.rightDeviceId = devices[1].deviceId;

      await this.startSide('left');
      if (this.rightDeviceId && this.rightDeviceId !== this.leftDeviceId) {
        await this.startSide('right');
      }
      if (!this.rightOn()) {
        this.messages.add({
          severity: 'warn',
          summary: 'Chỉ có 1 camera',
          detail: 'Không tìm thấy camera thứ hai — hệ thống chạy với một nguồn hình.',
        });
      }
    } catch {
      this.messages.add({
        severity: 'warn',
        summary: 'Không mở được camera',
        detail: 'Trình duyệt từ chối hoặc không có thiết bị camera. Kiểm tra thiết bị rồi thử lại.',
      });
    }
  }

  private async startSide(side: CameraSide): Promise<void> {
    const deviceId = side === 'left' ? this.leftDeviceId : this.rightDeviceId;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: deviceId
          ? { deviceId: { exact: deviceId }, width: 1280, height: 720 }
          : { width: 1280, height: 720 },
        audio: false,
      });
      const el =
        side === 'left'
          ? this.videoLeftEl()?.nativeElement
          : this.videoRightEl()?.nativeElement;
      if (el) {
        el.srcObject = stream;
        await el.play();
      }
      if (side === 'left') {
        this.leftStream = stream;
        this.leftOn.set(true);
      } else {
        this.rightStream = stream;
        this.rightOn.set(true);
      }
    } catch {
      if (side === 'left') {
        this.messages.add({
          severity: 'warn',
          summary: 'Camera trái lỗi',
          detail: 'Không kết nối được camera trái. Kiểm tra thiết bị/đường truyền.',
        });
      }
    }
  }

  private stopCameras(): void {
    this.stopRecording(false);
    this.leftStream?.getTracks().forEach((t) => t.stop());
    this.rightStream?.getTracks().forEach((t) => t.stop());
    this.leftStream = null;
    this.rightStream = null;
    const leftEl = this.videoLeftEl()?.nativeElement;
    const rightEl = this.videoRightEl()?.nativeElement;
    if (leftEl) leftEl.srcObject = null;
    if (rightEl) rightEl.srcObject = null;
    this.leftOn.set(false);
    this.rightOn.set(false);
  }

  private captureStream(): MediaStream | null {
    if (this.captureSource === 'right' && this.rightStream) return this.rightStream;
    return this.leftStream ?? this.rightStream;
  }

  private captureVideoEl(): HTMLVideoElement | undefined {
    if (this.captureSource === 'right' && this.rightOn()) {
      return this.videoRightEl()?.nativeElement;
    }
    return this.videoLeftEl()?.nativeElement;
  }

  /** Chụp khung hình hiện tại làm minh chứng cho lỗi Làm chậm mới nhất (UC-12.1). */
  captureSnapshot(): void {
    const sess = this.session();
    const lastError = this.latestPhaseError();
    const el = this.captureVideoEl();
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

  // ----- Quay clip minh chứng cho lỗi Tổng hợp (UC-13.1) -----
  startRecording(): void {
    const stream = this.captureStream();
    if (!stream || !this.cameraOn()) {
      this.messages.add({
        severity: 'warn',
        summary: 'Camera tắt',
        detail: 'Bật camera để quay clip minh chứng.',
      });
      return;
    }
    try {
      this.recordedChunks = [];
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      this.recorder = new MediaRecorder(stream, { mimeType });
      this.recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) this.recordedChunks.push(ev.data);
      };
      this.recorder.start(1000);
      this.recordStartMs = Date.now();
      this.recording.set(true);
    } catch {
      this.messages.add({
        severity: 'warn',
        summary: 'Không quay được video',
        detail: 'Trình duyệt không hỗ trợ ghi hình từ camera này.',
      });
    }
  }

  stopRecordingAndSave(): void {
    this.stopRecording(true);
  }

  private stopRecording(save: boolean): void {
    const recorder = this.recorder;
    if (!recorder || recorder.state === 'inactive') {
      this.recording.set(false);
      return;
    }
    const sess = this.session();
    const lastError = this.latestPhaseError();
    recorder.onstop = () => {
      this.recording.set(false);
      if (!save) return;
      if (!sess || !lastError || lastError.phase !== 'global') {
        this.messages.add({
          severity: 'warn',
          summary: 'Chưa có lỗi Tổng hợp',
          detail: 'Ghi nhận lỗi ở phần Tổng hợp trước, rồi quay clip minh chứng.',
        });
        return;
      }
      const blob = new Blob(this.recordedChunks, { type: 'video/webm' });
      if (blob.size === 0) return;
      const startOffset = Math.max(0, (this.recordStartMs - this.sessionStartMs) / 1000);
      const endOffset = Math.max(startOffset, (Date.now() - this.sessionStartMs) / 1000);
      this.evidenceApi
        .uploadVideo(lastError.id, sess.id, startOffset, endOffset, blob)
        .subscribe(() => {
          this.errors.update((list) =>
            list.map((e) =>
              e.id === lastError.id ? { ...e, has_video: true } : e,
            ),
          );
          this.messages.add({
            severity: 'success',
            summary: 'Đã lưu clip',
            detail: 'Video minh chứng đã gắn vào lỗi Tổng hợp mới nhất.',
          });
        });
    };
    recorder.stop();
    this.recorder = null;
  }

  // ----- Âm thanh: phát câu lệnh rồi nhạc (BR-09) -----
  private resolveAudio(sess: SessionOut, phase: ErrorPhase): void {
    this.audioApi.resolve(sess.march_type, phase, sess.practice_mode).subscribe({
      next: (res) => this.audioTracks.set(res),
      error: () => this.audioTracks.set(null),
    });
  }

  playCommandAndMusic(): void {
    if (this.audioPlaying()) {
      this.stopAudio();
      return;
    }
    const tracks = this.audioTracks();
    if (!tracks || (!tracks.command && !tracks.music)) {
      this.messages.add({
        severity: 'warn',
        summary: 'Chưa cấu hình âm thanh',
        detail: 'Chưa có file câu lệnh/nhạc cho tình huống này. Quản trị viên cần thêm ở mục Âm thanh.',
      });
      return;
    }
    const queue: number[] = [];
    if (tracks.command) queue.push(tracks.command.id);
    if (tracks.music) queue.push(tracks.music.id);
    this.audioPlaying.set(true);
    this.playQueue(queue, 0);
  }

  private playQueue(trackIds: number[], index: number): void {
    if (index >= trackIds.length) {
      this.stopAudio();
      return;
    }
    this.audioApi.fetchFile(trackIds[index]).subscribe({
      next: (blob) => {
        if (!this.audioPlaying()) return;
        const url = URL.createObjectURL(blob);
        this.audioUrls.push(url);
        this.audioEl = new Audio(url);
        this.audioEl.onended = () => this.playQueue(trackIds, index + 1);
        this.audioEl.onerror = () => this.playQueue(trackIds, index + 1);
        void this.audioEl.play();
      },
      error: () => this.playQueue(trackIds, index + 1),
    });
  }

  private stopAudio(): void {
    this.audioEl?.pause();
    this.audioEl = null;
    this.audioUrls.forEach((u) => URL.revokeObjectURL(u));
    this.audioUrls = [];
    this.audioPlaying.set(false);
  }

  // ----- Kết thúc / hủy phiên -----
  finishSession(): void {
    const sess = this.session();
    if (!sess) return;
    // Phiên đã tự kết thúc (trượt sớm) thì chỉ điều hướng sang kết quả.
    if (sess.status !== 'running') {
      this.cleanupAndGo(sess.id);
      return;
    }
    this.confirm.confirm({
      header: 'Kết thúc phiên chấm',
      message: 'Bạn muốn kết thúc và xem kết quả phiên chấm này?',
      icon: 'pi pi-flag',
      acceptLabel: 'Kết thúc & xem kết quả',
      rejectLabel: 'Ở lại',
      accept: () => {
        this.finishing.set(true);
        this.sessionApi.complete(sess.id).subscribe({
          next: () => {
            this.finishing.set(false);
            this.cleanupAndGo(sess.id);
          },
          error: () => this.finishing.set(false),
        });
      },
    });
  }

  private cleanupAndGo(sessionId: number): void {
    this.stopAudio();
    this.stopCameras();
    this.router.navigate(['/sessions', sessionId]);
  }

  resetToSetup(): void {
    const sess = this.session();
    if (sess && sess.status === 'running') {
      this.confirm.confirm({
        header: 'Hủy phiên chấm',
        message: 'Phiên đang chấm sẽ bị hủy (không lưu kết quả). Tiếp tục?',
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: 'Hủy phiên',
        rejectLabel: 'Ở lại',
        accept: () => {
          this.sessionApi.abort(sess.id).subscribe({
            next: () => this.doReset(),
            error: () => this.doReset(),
          });
        },
      });
      return;
    }
    this.doReset();
  }

  private doReset(): void {
    this.stopAudio();
    this.stopCameras();
    this.session.set(null);
    this.errors.set([]);
    this.stage.set('setup');
  }

  ngOnDestroy(): void {
    this.stopAudio();
    this.stopCameras();
  }
}
