import { Component, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { Button } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { InputNumber } from 'primeng/inputnumber';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { Tag } from 'primeng/tag';
import { Dialog } from 'primeng/dialog';
import { ConfirmationService, MessageService, PrimeTemplate } from 'primeng/api';
import { MarchTypeService } from '../../core/services/march-type.service';
import { MarchTypeCreate, MarchTypeOut, MarchTypeUpdate } from '../../core/models';

@Component({
  selector: 'app-march-types',
  imports: [
    ReactiveFormsModule,
    FormsModule,
    TableModule,
    Button,
    InputText,
    InputNumber,
    ToggleSwitch,
    Tag,
    Dialog,
    PrimeTemplate,
  ],
  templateUrl: './march-types.html',
  styleUrl: './march-types.scss',
})
export class MarchTypes {
  private readonly api = inject(MarchTypeService);
  private readonly fb = inject(FormBuilder);
  private readonly confirm = inject(ConfirmationService);
  private readonly messages = inject(MessageService);

  readonly items = signal<MarchTypeOut[]>([]);
  readonly loading = signal(false);

  readonly dialogVisible = signal(false);
  readonly saving = signal(false);
  readonly editingId = signal<number | null>(null);
  /** Code là khóa nghiệp vụ: chỉ nhập khi tạo mới, không cho sửa. */
  readonly editingCode = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    code: ['', [Validators.required, Validators.maxLength(50), Validators.pattern(/^[a-z][a-z0-9_]*$/)]],
    label: ['', [Validators.required, Validators.maxLength(100)]],
    sort_order: this.fb.control<number>(0),
    is_active: [true],
  });

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.list(false).subscribe({
      next: (res) => {
        this.items.set(res);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  openCreate(): void {
    this.editingId.set(null);
    this.editingCode.set(null);
    const nextOrder = Math.max(0, ...this.items().map((m) => m.sort_order)) + 1;
    this.form.reset({ code: '', label: '', sort_order: nextOrder, is_active: true });
    this.form.controls.code.enable();
    this.dialogVisible.set(true);
  }

  openEdit(m: MarchTypeOut): void {
    this.editingId.set(m.id);
    this.editingCode.set(m.code);
    this.form.reset({
      code: m.code,
      label: m.label,
      sort_order: m.sort_order,
      is_active: m.is_active,
    });
    this.form.controls.code.disable();
    this.dialogVisible.set(true);
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.saving.set(true);
    const id = this.editingId();
    if (id == null) {
      this.api.create(v as MarchTypeCreate).subscribe({
        next: () => this.onSaved('Đã thêm loại động tác.'),
        error: () => this.saving.set(false),
      });
    } else {
      const payload: MarchTypeUpdate = {
        label: v.label,
        sort_order: v.sort_order,
        is_active: v.is_active,
      };
      this.api.update(id, payload).subscribe({
        next: () => this.onSaved('Đã cập nhật loại động tác.'),
        error: () => this.saving.set(false),
      });
    }
  }

  private onSaved(detail: string): void {
    this.saving.set(false);
    this.dialogVisible.set(false);
    this.messages.add({ severity: 'success', summary: 'Thành công', detail });
    this.load();
  }

  remove(m: MarchTypeOut): void {
    this.confirm.confirm({
      header: 'Xác nhận xoá',
      message: `Xoá loại động tác "${m.label}"? Nếu đã có phiên chấm/barem/nhạc dùng loại này, hệ thống sẽ chuyển sang ngừng kích hoạt thay vì xoá hẳn.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Xoá',
      rejectLabel: 'Huỷ',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => {
        this.api.remove(m.id).subscribe(() => {
          this.messages.add({
            severity: 'success',
            summary: 'Đã xử lý',
            detail: 'Loại động tác đã được xoá hoặc ngừng kích hoạt.',
          });
          this.load();
        });
      },
    });
  }
}
