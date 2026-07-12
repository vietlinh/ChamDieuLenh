import {
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe, DecimalPipe } from '@angular/common';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Button } from 'primeng/button';
import { Select } from 'primeng/select';
import { SelectButton } from 'primeng/selectbutton';
import { InputText } from 'primeng/inputtext';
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
  AudioTrackOut,
  CandidateOut,
  CriteriaOut,
  ErrorRecordOut,
  PracticeMode,
  SessionMarchType,
  SessionOut,
  Strictness,
} from '../../core/models';
import { MarchTypeService } from '../../core/services/march-type.service';
import {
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
  readonly marchTypes = inject(MarchTypeService);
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
  readonly marchTypeOptions = this.marchTypes.options;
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

  // ----- Ghi hình toàn bộ phiên (tự chạy khi camera bật, upload lúc kết thúc) -----
  private recorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private sessionStartMs = 0;

  // ----- Âm thanh: chọn nhạc từ thư viện và phát (UC-11.3) -----
  readonly audioPlaying = signal(false);
  readonly audioTracks = signal<AudioTrackOut[]>([]);
  selectedTrackId: number | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private audioUrls: string[] = [];

  // form ghi lỗi
  selectedCriterionId: number | null = null;
  deduction = 1;
  detail = '';

  readonly isExam = computed(() => this.session()?.practice_mode === 'exam');
  readonly totalDeducted = computed(() =>
    this.errors()
      .filter((e) => e.status === 'confirmed')
      .reduce((sum, e) => sum + e.deduction, 0),
  );
  readonly scoreSev = computed(() => scoreSeverity(this.currentScore()));
  readonly latestError = computed(() => this.errors()[0] ?? null);

  readonly modeLabel = (v: string) => label(PRACTICE_MODE_LABELS, v);
  readonly marchLabel = (v: string) => this.marchTypes.label(v);
  readonly strictLabel = (v: string) => label(STRICTNESS_LABELS, v);

  constructor() {
    this.marchTypes.ensureLoaded();
    // Danh mục nạp bất đồng bộ: chọn sẵn loại đầu tiên còn kích hoạt cho form thiết lập.
    effect(() => {
      const opts = this.marchTypes.options();
      if (opts.length && !opts.some((o) => o.value === this.marchType)) {
        this.marchType = opts[0].value;
      }
    });
    this.loadCandidates();
    this.loadAudioTracks();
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
          this.sessionStartMs = Date.now();
          this.loadCriteria(s.march_type);
          this.stage.set('active');
          this.creating.set(false);
        },
        error: () => this.creating.set(false),
      });
  }

  loadCriteria(marchType: SessionMarchType): void {
    this.criteriaApi.list(marchType, true).subscribe((res) => {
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
    // Đóng băng khung hình camera NGAY lúc bấm (drawImage đồng bộ) — sát thời điểm
    // phạm lỗi nhất; live stream vẫn chạy, còn upload chạy nền sau khi có ID lỗi.
    const frame = this.grabFrame();
    // Ghi lỗi và trừ điểm gộp trong một request; server tự tra điểm trừ từ barem.
    this.sessionApi
      .addError(sess.id, {
        criterion_id: crit.id,
        detail: this.detail || null,
        auto_confirm: true,
      })
      .subscribe({
        next: (res) => {
          this.errors.update((list) => [res.error, ...list]);
          this.attachAutoSnapshot(res.error.id, frame);
          if (res.score) {
            this.currentScore.set(res.score.value);
            this.isFailed.set(res.score.is_failed);
            if (res.score.is_failed) {
              this.session.update((s) => (s ? { ...s, status: 'failed' } : s));
              this.stopAudio();
              this.messages.add({
                severity: 'error',
                summary: 'Không đạt',
                detail: 'Điểm dưới 50 — thí sinh không đạt, phiên chấm kết thúc sớm.',
                life: 6000,
              });
            }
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
      // Camera có tín hiệu trong lúc phiên đang chấm → tự ghi hình video bài thi.
      this.startSessionRecording();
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
    // Dừng ghi hình trước khi ngắt track; dữ liệu đã thu vẫn giữ để upload lúc kết thúc.
    void this.stopSessionRecording();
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

  /**
   * Đóng băng khung hình hiện tại của nguồn quay thành blob PNG.
   * drawImage là thao tác đồng bộ nên khung hình được chốt tại đúng thời điểm gọi,
   * dù live stream vẫn chạy và việc upload phía sau nhanh hay chậm.
   */
  private grabFrame(): Promise<Blob | null> {
    const el = this.captureVideoEl();
    if (!el || !this.cameraOn()) return Promise.resolve(null);
    const canvas = document.createElement('canvas');
    canvas.width = el.videoWidth || 1280;
    canvas.height = el.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return Promise.resolve(null);
    ctx.drawImage(el, 0, 0, canvas.width, canvas.height);
    return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
  }

  /** Gắn ảnh đã đóng băng lúc ghi lỗi vào bản ghi vừa tạo (chạy nền, không chặn chấm). */
  private attachAutoSnapshot(errorId: number, frame: Promise<Blob | null>): void {
    const sess = this.session();
    if (!sess) return;
    frame.then((blob) => {
      if (!blob) return;
      this.evidenceApi.uploadSnapshot(errorId, sess.id, blob).subscribe(() => {
        this.errors.update((list) =>
          list.map((e) => (e.id === errorId ? { ...e, has_snapshot: true } : e)),
        );
      });
    });
  }

  /** Chụp thủ công khung hình hiện tại cho lỗi mới nhất (chụp lại/bổ sung, UC-12.1). */
  captureSnapshot(): void {
    const sess = this.session();
    const lastError = this.latestError();
    if (!sess || !lastError) {
      this.messages.add({
        severity: 'warn',
        summary: 'Chưa có lỗi',
        detail: 'Ghi nhận lỗi trước, rồi mới chụp minh chứng.',
      });
      return;
    }
    if (!this.cameraOn()) {
      this.messages.add({
        severity: 'warn',
        summary: 'Camera tắt',
        detail: 'Bật camera để chụp minh chứng.',
      });
      return;
    }
    this.grabFrame().then((blob) => {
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
            detail: 'Ảnh chụp đã gắn vào lỗi mới nhất (thay ảnh cũ nếu có).',
          });
        });
    });
  }

  // ----- Ghi hình toàn bộ phiên (video bài thi) -----
  /** Bắt đầu ghi hình khi phiên đang chấm và camera có tín hiệu; gọi lại vô hại. */
  private startSessionRecording(): void {
    if (this.stage() !== 'active') return;
    if (this.recorder && this.recorder.state !== 'inactive') return;
    const stream = this.captureStream();
    if (!stream) return;
    try {
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      this.recorder = new MediaRecorder(stream, { mimeType });
      this.recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) this.recordedChunks.push(ev.data);
      };
      this.recorder.start(1000);
    } catch {
      // Trình duyệt không hỗ trợ ghi hình — phiên vẫn chấm bình thường, chỉ không có video.
    }
  }

  /** Dừng ghi hình nhưng GIỮ dữ liệu đã thu để upload lúc kết thúc phiên. */
  private stopSessionRecording(): Promise<void> {
    return new Promise((resolve) => {
      const recorder = this.recorder;
      this.recorder = null;
      if (!recorder || recorder.state === 'inactive') {
        resolve();
        return;
      }
      recorder.onstop = () => resolve();
      recorder.stop();
    });
  }

  /** Chốt video đã ghi và upload thành "video bài thi" của phiên. */
  private async uploadSessionVideo(sessionId: number): Promise<void> {
    await this.stopSessionRecording();
    const blob = new Blob(this.recordedChunks, { type: 'video/webm' });
    this.recordedChunks = [];
    if (blob.size === 0) return;
    const duration = Math.max(0, (Date.now() - this.sessionStartMs) / 1000);
    try {
      await firstValueFrom(this.sessionApi.uploadSessionVideo(sessionId, duration, blob));
    } catch {
      this.messages.add({
        severity: 'warn',
        summary: 'Không lưu được video bài thi',
        detail: 'Kết quả chấm vẫn được lưu, nhưng video ghi hình upload thất bại.',
      });
    }
  }

  // ----- Âm thanh: người chấm tự chọn bản nhạc trong thư viện và phát -----
  private loadAudioTracks(): void {
    this.audioApi.list().subscribe({
      next: (res) => this.audioTracks.set(res),
      error: () => this.audioTracks.set([]),
    });
  }

  togglePlayTrack(): void {
    if (this.audioPlaying()) {
      this.stopAudio();
      return;
    }
    if (this.selectedTrackId == null) {
      this.messages.add({
        severity: 'warn',
        summary: 'Chưa chọn nhạc',
        detail: 'Chọn một bản nhạc trong danh sách trước khi phát.',
      });
      return;
    }
    this.audioPlaying.set(true);
    this.audioApi.fetchFile(this.selectedTrackId).subscribe({
      next: (blob) => {
        if (!this.audioPlaying()) return;
        const url = URL.createObjectURL(blob);
        this.audioUrls.push(url);
        this.audioEl = new Audio(url);
        this.audioEl.onended = () => this.stopAudio();
        this.audioEl.onerror = () => this.stopAudio();
        void this.audioEl.play();
      },
      error: () => {
        this.stopAudio();
        this.messages.add({
          severity: 'warn',
          summary: 'Không phát được',
          detail: 'Không tải được file nhạc. Kiểm tra lại trong mục Quản lý âm thanh.',
        });
      },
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
      void this.cleanupAndGo(sess.id);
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
          next: () => void this.cleanupAndGo(sess.id),
          error: () => this.finishing.set(false),
        });
      },
    });
  }

  /** Dừng mọi thứ, upload video bài thi (nếu có) rồi mới chuyển sang trang kết quả. */
  private async cleanupAndGo(sessionId: number): Promise<void> {
    this.finishing.set(true);
    this.stopAudio();
    await this.uploadSessionVideo(sessionId);
    this.stopCameras();
    this.finishing.set(false);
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
    // Hủy phiên thì bỏ luôn video đã ghi dở.
    this.recordedChunks = [];
    this.session.set(null);
    this.errors.set([]);
    this.stage.set('setup');
  }

  ngOnDestroy(): void {
    this.stopAudio();
    this.stopCameras();
  }
}
