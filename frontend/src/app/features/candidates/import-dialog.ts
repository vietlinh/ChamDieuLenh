import { Component, inject, model, output, signal } from '@angular/core';
import { Dialog } from 'primeng/dialog';
import { Button } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { Tag } from 'primeng/tag';
import { Message } from 'primeng/message';
import { FileUpload, FileSelectEvent } from 'primeng/fileupload';
import { MessageService, PrimeTemplate } from 'primeng/api';
import { CandidateService } from '../../core/services/candidate.service';
import { ImportPreviewResponse } from '../../core/models';

@Component({
  selector: 'app-import-dialog',
  imports: [Dialog, Button, TableModule, Tag, Message, FileUpload, PrimeTemplate],
  templateUrl: './import-dialog.html',
  styleUrl: './import-dialog.scss',
})
export class ImportDialog {
  private readonly api = inject(CandidateService);
  private readonly messages = inject(MessageService);

  readonly visible = model(false);
  readonly imported = output<void>();

  readonly preview = signal<ImportPreviewResponse | null>(null);
  readonly uploading = signal(false);
  readonly confirming = signal(false);
  readonly fileName = signal<string>('');

  onSelect(event: FileSelectEvent): void {
    const file = event.files?.[0];
    if (!file) return;
    this.fileName.set(file.name);
    this.uploading.set(true);
    this.preview.set(null);
    this.api.importPreview(file).subscribe({
      next: (res) => {
        this.preview.set(res);
        this.uploading.set(false);
      },
      error: () => this.uploading.set(false),
    });
  }

  confirmImport(): void {
    const p = this.preview();
    if (!p) return;
    this.confirming.set(true);
    this.api.importConfirm({ rows: p.rows }).subscribe({
      next: (res) => {
        this.confirming.set(false);
        this.messages.add({
          severity: 'success',
          summary: 'Hoàn tất',
          detail: `Đã thêm ${res.created} thí sinh, bỏ qua ${res.skipped}.`,
        });
        this.reset();
        this.imported.emit();
      },
      error: () => this.confirming.set(false),
    });
  }

  reset(): void {
    this.preview.set(null);
    this.fileName.set('');
  }

  close(): void {
    this.reset();
    this.visible.set(false);
  }
}
