import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecimalPipe } from '@angular/common';
import { TableModule } from 'primeng/table';
import { Button } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Dialog } from 'primeng/dialog';
import { Card } from 'primeng/card';
import { ConfirmationService, MessageService, PrimeTemplate } from 'primeng/api';
import { AudioService } from '../../core/services/audio.service';
import { AudioTrackOut } from '../../core/models';

@Component({
  selector: 'app-audio-library',
  imports: [
    FormsModule,
    DecimalPipe,
    TableModule,
    Button,
    InputText,
    Dialog,
    Card,
    PrimeTemplate,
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

  // Dialog thêm file
  readonly dialogVisible = signal(false);
  readonly saving = signal(false);
  name = '';
  note = '';
  selectedFile: File | null = null;

  // Nghe thử
  private previewAudio: HTMLAudioElement | null = null;
  private previewUrl: string | null = null;
  readonly previewingId = signal<number | null>(null);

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

  openDialog(): void {
    this.name = '';
    this.note = '';
    this.selectedFile = null;
    this.dialogVisible.set(true);
  }

  onFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.selectedFile = input.files?.[0] ?? null;
    // Gợi ý tên từ tên file nếu người dùng chưa nhập.
    if (this.selectedFile && !this.name.trim()) {
      this.name = this.selectedFile.name.replace(/\.[^.]+$/, '');
    }
  }

  save(): void {
    if (!this.name.trim()) {
      this.messages.add({
        severity: 'warn',
        summary: 'Thiếu tên',
        detail: 'Nhập tên hiển thị cho file nhạc.',
      });
      return;
    }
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
      this.api.upload(this.name.trim(), this.note.trim(), duration, file).subscribe({
        next: () => {
          this.saving.set(false);
          this.dialogVisible.set(false);
          this.messages.add({
            severity: 'success',
            summary: 'Đã lưu',
            detail: 'File âm thanh đã được thêm vào thư viện.',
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
      message: `Xóa "${track.name}" khỏi thư viện?`,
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
