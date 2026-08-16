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
  PracticeMode,
  SessionMarchType,
  SessionOut,
  SessionReviewItem,
  Strictness,
} from '../../core/models';
import { MarchTypeService } from '../../core/services/march-type.service';
import {
  PRACTICE_MODE_LABELS,
  STRICTNESS_LABELS,
  label,
  scoreSeverity,
} from '../../shared/labels';

type Stage = 'setup' | 'active' | 'review';
type CameraSide = 'left' | 'right';

/**
 * Một "mốc lỗi": người chấm bấm phím tại thời điểm quan sát thấy lỗi.
 * Tiêu chí barem và điểm trừ chỉ được gán ở bước review sau khi thi xong.
 */
interface MarkRow {
  /** Khoá cục bộ, ổn định trong suốt vòng đời hàng (dùng cho @for track). */
  key: number;
  /** Id bản ghi lỗi trên server; null khi request tạo mốc chưa xong hoặc lỗi mạng. */
  errorId: number | null;
  /** Giây tính từ lúc bấm nút quay video. */
  offset: number;
  markedAt: Date;
  /** Ảnh đóng băng từ camera trái tại thời điểm bấm, xem nhanh ở bước review. */
  snapshotUrl: string | null;
  /** Ảnh đóng băng từ camera phải (nếu đang bật), song song với snapshotUrl. */
  snapshotUrl2: string | null;
  criterionId: number | null;
  detail: string;
  /** Người chấm đánh dấu bỏ qua mốc này (bấm nhầm / không phải lỗi). */
  skipped: boolean;
  saveFailed: boolean;
}

/** Số giây tua lùi trước mốc lỗi khi xem lại, để thấy cả động tác dẫn tới lỗi. */
const REPLAY_PRE_ROLL = 2;
/** Chặn bấm phím dội (giữ phím / bấm liên tiếp quá nhanh). */
const MARK_COOLDOWN_MS = 300;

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
  ],
  templateUrl: './scoring.html',
  styleUrl: './scoring.scss',
  host: { '(document:keydown)': 'onKeyDown($event)' },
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
  private readonly replayEl =
    viewChild<ElementRef<HTMLVideoElement>>('replayRef');
  private readonly replayEl2 =
    viewChild<ElementRef<HTMLVideoElement>>('replayRef2');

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
  readonly marks = signal<MarkRow[]>([]);
  readonly finishing = signal(false);
  private markKeySeq = 0;
  private lastMarkMs = 0;
  /** Ảnh đóng băng đang chờ (có thể xong sau khi server trả id mốc lỗi): trái + phải. */
  private pendingFrames = new Map<number, { left: Promise<Blob | null>; right: Promise<Blob | null> }>();
  private objectUrls: string[] = [];

  // ----- Camera (2 nguồn trái/phải, UC-11.1) -----
  readonly cameraDevices = signal<MediaDeviceInfo[]>([]);
  leftDeviceId: string | null = null;
  rightDeviceId: string | null = null;
  readonly leftOn = signal(false);
  readonly rightOn = signal(false);
  readonly cameraOn = computed(() => this.leftOn() || this.rightOn());
  private leftStream: MediaStream | null = null;
  private rightStream: MediaStream | null = null;

  // ----- Ghi hình bài thi (cả 2 camera song song) + đồng hồ đếm từ lúc bấm nút quay -----
  private leftRecorder: MediaRecorder | null = null;
  private rightRecorder: MediaRecorder | null = null;
  private leftChunks: Blob[] = [];
  private rightChunks: Blob[] = [];
  private recordStartMs = 0;
  private tickHandle: ReturnType<typeof setInterval> | null = null;
  readonly recording = signal(false);
  readonly elapsedMs = signal(0);
  /** Đồng hồ hiển thị: đếm từ lúc bấm nút quay, giữ nguyên số cuối khi dừng. */
  readonly elapsedLabel = computed(() => formatClock(this.elapsedMs() / 1000));
  readonly recordedUrl = signal<string | null>(null);
  /** Bản ghi camera phải để xem lại song song (null nếu camera phải không bật). */
  readonly recordedUrl2 = signal<string | null>(null);
  readonly recordedDuration = signal(0);

  // ----- Âm thanh: chọn nhạc từ thư viện và phát (UC-11.3) -----
  readonly audioPlaying = signal(false);
  readonly audioTracks = signal<AudioTrackOut[]>([]);
  selectedTrackId: number | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private audioUrls: string[] = [];

  readonly isExam = computed(() => this.session()?.practice_mode === 'exam');
  /** Mốc mới nhất lên đầu khi đang quan sát, để người chấm thấy ngay phản hồi. */
  readonly marksDesc = computed(() => [...this.marks()].reverse());
  private readonly criteriaById = computed(
    () => new Map(this.criteria().map((c) => [c.id, c])),
  );

  readonly countedMarks = computed(() =>
    this.marks().filter((m) => !m.skipped && m.criterionId != null),
  );
  readonly unassignedCount = computed(
    () => this.marks().filter((m) => !m.skipped && m.criterionId == null).length,
  );
  readonly totalDeducted = computed(() =>
    this.countedMarks().reduce(
      (sum, m) => sum + (this.criteriaById().get(m.criterionId!)?.weight ?? 0),
      0,
    ),
  );
  /** Điểm tạm tính phía client; server vẫn là nơi chốt điểm chính thức. */
  readonly provisionalScore = computed(() =>
    Math.max(0, 100 - this.totalDeducted()),
  );
  readonly willFail = computed(() => this.isExam() && this.provisionalScore() < 50);
  readonly scoreSev = computed(() => scoreSeverity(this.provisionalScore()));

  readonly modeLabel = (v: string) => label(PRACTICE_MODE_LABELS, v);
  readonly marchLabel = (v: string) => this.marchTypes.label(v);
  readonly strictLabel = (v: string) => label(STRICTNESS_LABELS, v);
  readonly clock = formatClock;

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
          this.marks.set([]);
          this.elapsedMs.set(0);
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

  // ===== Bước 1: quan sát và bấm phím đánh dấu mốc lỗi =====

  /** Space đánh dấu lỗi khi đang quay; bỏ qua nếu con trỏ đang ở ô nhập liệu. */
  onKeyDown(event: KeyboardEvent): void {
    if (event.code !== 'Space' && event.key !== ' ') return;
    if (this.stage() !== 'active' || !this.recording()) return;
    const el = event.target as HTMLElement | null;
    if (el && (el.isContentEditable || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) {
      return;
    }
    // Chặn Space cuộn trang / kích hoạt lại nút đang focus (nút "Bắt đầu quay").
    event.preventDefault();
    if (event.repeat) return;
    this.markError();
  }

  /** Ghi một mốc lỗi tại thời điểm hiện tại của bài thi. */
  markError(): void {
    const sess = this.session();
    if (!sess || !this.recording()) return;
    const now = Date.now();
    if (now - this.lastMarkMs < MARK_COOLDOWN_MS) return;
    this.lastMarkMs = now;

    const offset = (now - this.recordStartMs) / 1000;
    // Đóng băng khung hình NGAY lúc bấm (drawImage đồng bộ) — sát thời điểm phạm lỗi
    // nhất; live stream vẫn chạy, việc upload chạy nền. Chụp cả 2 camera song song.
    const frames = this.grabFrames();
    const row: MarkRow = {
      key: ++this.markKeySeq,
      errorId: null,
      offset,
      markedAt: new Date(now),
      snapshotUrl: null,
      snapshotUrl2: null,
      criterionId: null,
      detail: '',
      skipped: false,
      saveFailed: false,
    };
    this.marks.update((list) => [...list, row]);
    this.pendingFrames.set(row.key, frames);
    frames.left.then((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      this.objectUrls.push(url);
      this.patchMark(row.key, { snapshotUrl: url });
    });
    frames.right.then((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      this.objectUrls.push(url);
      this.patchMark(row.key, { snapshotUrl2: url });
    });
    this.saveMark(row.key);
  }

  /** Tạo bản ghi mốc lỗi trên server rồi đính ảnh minh chứng (chạy nền). */
  private saveMark(key: number): Promise<void> {
    const sess = this.session();
    const row = this.marks().find((m) => m.key === key);
    if (!sess || !row || row.errorId != null) return Promise.resolve();
    return new Promise((resolve) => {
      this.sessionApi.addMarker(sess.id, row.offset).subscribe({
        next: (res) => {
          this.patchMark(key, { errorId: res.error.id, saveFailed: false });
          this.attachSnapshot(key, res.error.id, sess.id);
          resolve();
        },
        error: () => {
          this.patchMark(key, { saveFailed: true });
          resolve();
        },
      });
    });
  }

  private attachSnapshot(key: number, errorId: number, sessionId: number): void {
    const frames = this.pendingFrames.get(key);
    if (!frames) return;
    this.pendingFrames.delete(key);
    frames.left.then((blob) => {
      if (!blob) return;
      this.evidenceApi.uploadSnapshot(errorId, sessionId, blob).subscribe({
        error: () => {
          /* Mất ảnh minh chứng không được chặn việc chấm; mốc lỗi vẫn còn. */
        },
      });
    });
    frames.right.then((blob) => {
      if (!blob) return;
      this.evidenceApi.uploadSnapshotSecondary(errorId, sessionId, blob).subscribe({
        error: () => {
          /* Mất ảnh minh chứng camera 2 không được chặn việc chấm; mốc lỗi vẫn còn. */
        },
      });
    });
  }

  private patchMark(key: number, patch: Partial<MarkRow>): void {
    this.marks.update((list) =>
      list.map((m) => (m.key === key ? { ...m, ...patch } : m)),
    );
  }

  // ===== Ghi hình + đồng hồ =====

  /** Bấm nút quay: bắt đầu ghi hình bài thi và chạy đồng hồ đếm. */
  startRecording(): void {
    if (this.recording()) return;
    if (!this.cameraOn()) {
      this.messages.add({
        severity: 'warn',
        summary: 'Camera chưa bật',
        detail: 'Phiên vẫn chấm được nhưng sẽ không có video và ảnh minh chứng.',
        life: 5000,
      });
    }
    this.recordStartMs = Date.now();
    this.elapsedMs.set(0);
    this.leftChunks = [];
    this.rightChunks = [];
    this.setRecordedUrl(null);
    this.startMediaRecorders();
    this.recording.set(true);
    this.tickHandle = setInterval(
      () => this.elapsedMs.set(Date.now() - this.recordStartMs),
      200,
    );
    // Nhả focus khỏi nút vừa bấm để Space không kích hoạt lại chính nút đó.
    (document.activeElement as HTMLElement | null)?.blur();
    this.messages.add({
      severity: 'info',
      summary: 'Bắt đầu ghi hình',
      detail: 'Bấm phím Space mỗi khi thấy lỗi — chọn tiêu chí barem sau khi thi xong.',
      life: 5000,
    });
  }

  /** Kết thúc bài thi: dừng quay, dừng camera và chuyển sang bước review. */
  async stopRecordingAndReview(): Promise<void> {
    if (!this.recording()) return;
    this.recording.set(false);
    if (this.tickHandle) {
      clearInterval(this.tickHandle);
      this.tickHandle = null;
    }
    this.recordedDuration.set(this.elapsedMs() / 1000);
    this.stopAudio();
    await this.stopMediaRecorders();
    this.stopCameras();

    // Video xem lại ở bước review: cả 2 camera, song song.
    const blob = this.recordedBlobLeft();
    this.setRecordedUrl(blob ? URL.createObjectURL(blob) : null);
    const blob2 = this.recordedBlobRight();
    this.setRecordedUrl2(blob2 ? URL.createObjectURL(blob2) : null);

    // Mốc lưu hụt (mất mạng lúc bấm) được thử lại trước khi người chấm gán barem.
    await Promise.all(
      this.marks().filter((m) => m.errorId == null).map((m) => this.saveMark(m.key)),
    );
    this.stage.set('review');
  }

  /** Ghi hình song song cả 2 camera (mỗi bên một MediaRecorder độc lập). */
  private startMediaRecorders(): void {
    this.leftRecorder = this.createRecorder(this.leftStream, (b) => this.leftChunks.push(b));
    this.rightRecorder = this.createRecorder(this.rightStream, (b) => this.rightChunks.push(b));
  }

  private createRecorder(stream: MediaStream | null, onChunk: (blob: Blob) => void): MediaRecorder | null {
    if (!stream) return null;
    try {
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const recorder = new MediaRecorder(stream, { mimeType });
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) onChunk(ev.data);
      };
      recorder.start(1000);
      return recorder;
    } catch {
      // Trình duyệt không hỗ trợ ghi hình — phiên vẫn chấm bình thường, chỉ không có video.
      return null;
    }
  }

  /** Dừng ghi hình cả 2 camera nhưng GIỮ dữ liệu đã thu để review và upload lúc kết thúc. */
  private async stopMediaRecorders(): Promise<void> {
    await Promise.all([this.stopRecorder(this.leftRecorder), this.stopRecorder(this.rightRecorder)]);
    this.leftRecorder = null;
    this.rightRecorder = null;
  }

  private stopRecorder(recorder: MediaRecorder | null): Promise<void> {
    return new Promise((resolve) => {
      if (!recorder || recorder.state === 'inactive') {
        resolve();
        return;
      }
      recorder.onstop = () => resolve();
      recorder.stop();
    });
  }

  private recordedBlobLeft(): Blob | null {
    if (!this.leftChunks.length) return null;
    return new Blob(this.leftChunks, { type: 'video/webm' });
  }

  private recordedBlobRight(): Blob | null {
    if (!this.rightChunks.length) return null;
    return new Blob(this.rightChunks, { type: 'video/webm' });
  }

  private setRecordedUrl(url: string | null): void {
    const old = this.recordedUrl();
    if (old) URL.revokeObjectURL(old);
    if (url) this.objectUrls.push(url);
    this.recordedUrl.set(url);
  }

  private setRecordedUrl2(url: string | null): void {
    const old = this.recordedUrl2();
    if (old) URL.revokeObjectURL(old);
    if (url) this.objectUrls.push(url);
    this.recordedUrl2.set(url);
  }

  // ===== Bước 2: review, gán tiêu chí barem cho từng mốc lỗi =====

  /** Tua cả 2 bản ghi về ngay trước mốc lỗi để xem lại khoảnh khắc đó. */
  replayMark(row: MarkRow): void {
    const at = Math.max(0, row.offset - REPLAY_PRE_ROLL);
    const el = this.replayEl()?.nativeElement;
    if (el) {
      el.currentTime = at;
      void el.play();
    }
    const el2 = this.replayEl2()?.nativeElement;
    if (el2) {
      el2.currentTime = at;
      void el2.play();
    }
  }

  onMarkCriterionChange(row: MarkRow, criterionId: number | null): void {
    this.patchMark(row.key, { criterionId, skipped: criterionId ? false : row.skipped });
  }

  onMarkDetailChange(row: MarkRow, detail: string): void {
    this.patchMark(row.key, { detail });
  }

  toggleSkip(row: MarkRow): void {
    this.patchMark(row.key, { skipped: !row.skipped });
  }

  markDeduction(row: MarkRow): number | null {
    if (row.criterionId == null) return null;
    return this.criteriaById().get(row.criterionId)?.weight ?? null;
  }

  /** Chốt toàn bộ mốc lỗi: upload video, gửi barem đã gán, kết thúc phiên. */
  finalizeReview(): void {
    const sess = this.session();
    if (!sess) return;
    if (this.unassignedCount() > 0) {
      this.messages.add({
        severity: 'warn',
        summary: 'Còn mốc chưa xử lý',
        detail: `${this.unassignedCount()} mốc lỗi chưa chọn tiêu chí. Chọn tiêu chí hoặc đánh dấu bỏ qua.`,
        life: 5000,
      });
      return;
    }
    this.confirm.confirm({
      header: 'Chốt điểm & kết thúc phiên',
      message: this.isExam()
        ? `Chốt ${this.countedMarks().length} lỗi, điểm dự kiến ${this.provisionalScore()}. Sau khi chốt không sửa được nữa.`
        : `Chốt ${this.countedMarks().length} lỗi cho phiên luyện tập này?`,
      icon: 'pi pi-flag',
      acceptLabel: 'Chốt điểm & kết thúc',
      rejectLabel: 'Xem lại',
      accept: () => void this.submitReview(sess.id),
    });
  }

  private async submitReview(sessionId: number): Promise<void> {
    this.finishing.set(true);
    const dropped = this.marks().filter((m) => m.errorId == null && !m.skipped).length;
    if (dropped > 0) {
      this.messages.add({
        severity: 'warn',
        summary: 'Có mốc không lưu được',
        detail: `${dropped} mốc lỗi không gửi được lên server và sẽ không được tính điểm.`,
        life: 6000,
      });
    }
    await this.uploadSessionVideo(sessionId);

    const items: SessionReviewItem[] = this.marks()
      .filter((m) => m.errorId != null)
      .map((m) => ({
        error_record_id: m.errorId!,
        criterion_id: m.skipped ? null : m.criterionId,
        detail: m.detail.trim() || null,
      }));

    this.sessionApi.review(sessionId, { items, complete: true }).subscribe({
      next: () => {
        this.finishing.set(false);
        this.router.navigate(['/sessions', sessionId]);
      },
      error: () => this.finishing.set(false),
    });
  }

  /** Chốt video đã ghi (2 camera) và upload thành "video bài thi" của phiên. */
  private async uploadSessionVideo(sessionId: number): Promise<void> {
    const left = this.recordedBlobLeft();
    const right = this.recordedBlobRight();

    if (left && left.size > 0) {
      try {
        await firstValueFrom(this.sessionApi.uploadSessionVideo(sessionId, this.recordedDuration(), left));
      } catch {
        this.messages.add({
          severity: 'warn',
          summary: 'Không lưu được video camera trái',
          detail: 'Kết quả chấm vẫn được lưu, nhưng video ghi hình upload thất bại.',
        });
      }
    }

    if (right && right.size > 0) {
      try {
        await firstValueFrom(
          this.sessionApi.uploadSessionVideoSecondary(sessionId, this.recordedDuration(), right),
        );
      } catch {
        this.messages.add({
          severity: 'warn',
          summary: 'Không lưu được video camera phải',
          detail: 'Kết quả chấm vẫn được lưu, nhưng video ghi hình upload thất bại.',
        });
      }
    }

    this.leftChunks = [];
    this.rightChunks = [];
  }

  // ----- Camera (2 nguồn) -----
  async toggleCamera(): Promise<void> {
    if (this.cameraOn()) {
      if (this.recording()) {
        this.messages.add({
          severity: 'warn',
          summary: 'Đang ghi hình',
          detail: 'Kết thúc bài thi trước khi tắt camera.',
        });
        return;
      }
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

  /**
   * Đóng băng khung hình hiện tại của CẢ 2 camera thành blob PNG (song song).
   * drawImage là thao tác đồng bộ nên khung hình được chốt tại đúng thời điểm gọi,
   * dù live stream vẫn chạy và việc upload phía sau nhanh hay chậm.
   */
  private grabFrames(): { left: Promise<Blob | null>; right: Promise<Blob | null> } {
    return {
      left: this.grabFrameFrom(this.videoLeftEl()?.nativeElement, this.leftOn()),
      right: this.grabFrameFrom(this.videoRightEl()?.nativeElement, this.rightOn()),
    };
  }

  private grabFrameFrom(el: HTMLVideoElement | undefined, on: boolean): Promise<Blob | null> {
    if (!el || !on) return Promise.resolve(null);
    const canvas = document.createElement('canvas');
    canvas.width = el.videoWidth || 1280;
    canvas.height = el.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return Promise.resolve(null);
    ctx.drawImage(el, 0, 0, canvas.width, canvas.height);
    return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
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

  // ----- Hủy phiên -----
  resetToSetup(): void {
    const sess = this.session();
    if (sess && sess.status === 'running') {
      this.confirm.confirm({
        header: 'Hủy phiên chấm',
        message: 'Phiên đang chấm sẽ bị hủy (không lưu điểm, không lưu video). Tiếp tục?',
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
    if (this.tickHandle) {
      clearInterval(this.tickHandle);
      this.tickHandle = null;
    }
    this.recording.set(false);
    void this.stopMediaRecorders();
    this.stopCameras();
    this.releaseObjectUrls();
    // Hủy phiên thì bỏ luôn video đã ghi dở.
    this.leftChunks = [];
    this.rightChunks = [];
    this.recordedUrl.set(null);
    this.recordedUrl2.set(null);
    this.pendingFrames.clear();
    this.session.set(null);
    this.marks.set([]);
    this.elapsedMs.set(0);
    this.stage.set('setup');
  }

  private releaseObjectUrls(): void {
    this.objectUrls.forEach((u) => URL.revokeObjectURL(u));
    this.objectUrls = [];
  }

  ngOnDestroy(): void {
    this.stopAudio();
    if (this.tickHandle) clearInterval(this.tickHandle);
    void this.stopMediaRecorders();
    this.stopCameras();
    this.releaseObjectUrls();
  }
}

/** Định dạng giây thành mm:ss (hoặc h:mm:ss khi bài thi dài hơn 1 giờ). */
function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}
