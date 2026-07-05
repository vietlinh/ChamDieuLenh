import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecimalPipe } from '@angular/common';
import { TableModule } from 'primeng/table';
import { Button } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { SelectButton } from 'primeng/selectbutton';
import { Tag } from 'primeng/tag';
import { Dialog } from 'primeng/dialog';
import { Card } from 'primeng/card';
import { ConfirmationService, MessageService } from 'primeng/api';
import { AudioService } from '../../core/services/audio.service';
import { AudioTrackOut } from '../../core/models';
import { MARCH_TYPE_LABELS, PHASE_LABELS, PRACTICE_MODE_LABELS, label } from '../../shared/labels';

type TrackKind = 'command' | 'music';

@Component({
  selector: 'app-audio-library',
  imports: [
    FormsModule,
    DecimalPipe,
    TableModule,
    Button,
    InputText,
    SelectButton,
    Tag,
    Dialog,
    Card,
  ],
  templateUrl: './audio-library.html',
  styleUrl: './audio-library.scss',
})
export class AudioLibrary {
  private readonly api = inject(AudioService);
  private readonly confirm = inject(ConfirmationService);
  private readonly messages = inject(MessageService);

  readonly items = signal<AudioTrackOut[]>([]);
  readonly loading = signal(false);

  // Dialog thêm/thay file
  readonly dialogVisible = signal(false);
  readonly saving = signal(false);
  kind: TrackKind = 'music';
  marchType = 'march';
  phase = 'local';
  practiceMode = 'exam';
  contentKey = '';
  selectedFile: File | null = null;

  readonly kindOptions = [
    { label: 'Nhạc', value: 'music' as TrackKind },
    { label: 'Câu lệnh "Nghiêm. Đi đều bước"', value: 'command' as TrackKind },
  ];
  readonly marchOptions = [
    { label: 'Đi đều', value: 'march' },
    { label: 'Nghiêm / Nghỉ', value: 'attention' },
  ];
  readonly phaseOptions = [
    { label: 'Làm chậm', value: 'local' },
    { label: 'Tổng hợp', value: 'global' },
  ];
  readonly modeOptions = [
    { label: 'Kiểm tra', value: 'exam' },
    { label: 'Luyện tập', value: 'practice' },
  ];

  // Nghe thử
  private previewAudio: HTMLAudioElement | null = null;
  private previewUrl: string | null = null;
  readonly previewingId = signal<number | null>(null);

  readonly marchLabel = (v: string) => label(MARCH_TYPE_LABELS, v);
  readonly phaseLabel = (v: string) => label(PHASE_LABELS, v);
  readonly modeLabel = (v: string) => label(PRACTICE_MODE_LABELS, v);

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.list().subscribe({
      next: (res) => {
        this.items.set(res);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  isCommand(t: AudioTrackOut): boolean {
    return t.track_type === 'command';
  }

  openDialog(): void {
    this.kind = 'music';
    this.marchType = 'march';
    this.phase = 'local';
    this.practiceMode = 'exam';
    this.contentKey = '';
    this.selectedFile = null;
    this.dialogVisible.set(true);
  }

  onFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.selectedFile = input.files?.[0] ?? null;
  }

  save(): void {
    if (!this.selectedFile) {
      this.messages.add({
        severity: 'warn',
        summary: 'Thiếu file',
        detail: 'Chọn file âm thanh trước khi lưu.',
      });
      return;
    }
    this.saving.set(true);
    const file = this.selectedFile;
    // Đọc thời lượng file trước khi upload để lưu duration_seconds.
    this.readDuration(file).then((duration) => {
      this.api
        .upload(this.kind, this.marchType, this.phase, this.practiceMode, this.contentKey, duration, file)
        .subscribe({
          next: () => {
            this.saving.set(false);
            this.dialogVisible.set(false);
            this.messages.add({
              severity: 'success',
              summary: 'Đã lưu',
              detail: 'File âm thanh đã được cập nhật cho tình huống này.',
            });
            this.load();
          },
          error: () => this.saving.set(false),
        });
    });
  }

  private readDuration(file: File): Promise<number> {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const audio = new Audio(url);
      audio.onloadedmetadata = () => {
        URL.revokeObjectURL(url);
        resolve(Number.isFinite(audio.duration) ? Math.round(audio.duration * 100) / 100 : 0);
      };
      audio.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(0);
      };
    });
  }

  preview(track: AudioTrackOut): void {
    if (this.previewingId() === track.id) {
      this.stopPreview();
      return;
    }
    this.stopPreview();
    this.previewingId.set(track.id);
    this.api.fetchFile(track.id).subscribe({
      next: (blob) => {
        if (this.previewingId() !== track.id) return;
        this.previewUrl = URL.createObjectURL(blob);
        this.previewAudio = new Audio(this.previewUrl);
        this.previewAudio.onended = () => this.stopPreview();
        void this.previewAudio.play();
      },
      error: () => this.stopPreview(),
    });
  }

  private stopPreview(): void {
    this.previewAudio?.pause();
    this.previewAudio = null;
    if (this.previewUrl) {
      URL.revokeObjectURL(this.previewUrl);
      this.previewUrl = null;
    }
    this.previewingId.set(null);
  }

  remove(track: AudioTrackOut): void {
    this.confirm.confirm({
      header: 'Xóa file âm thanh',
      message: `Xóa file cho tình huống "${track.track_type}"?`,
      icon: 'pi pi-trash',
      acceptLabel: 'Xóa',
      rejectLabel: 'Hủy',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => {
        this.api.remove(track.id).subscribe(() => {
          this.messages.add({ severity: 'success', summary: 'Đã xóa', detail: 'File âm thanh đã bị xóa.' });
          this.load();
        });
      },
    });
  }

  ngOnDestroy(): void {
    this.stopPreview();
  }
}
