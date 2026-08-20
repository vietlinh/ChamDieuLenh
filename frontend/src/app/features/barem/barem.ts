import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { DecimalPipe } from '@angular/common';
import { TableModule } from 'primeng/table';
import { Button } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { Textarea } from 'primeng/textarea';
import { InputNumber } from 'primeng/inputnumber';
import { Select } from 'primeng/select';
import { SelectButton } from 'primeng/selectbutton';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { Tag } from 'primeng/tag';
import { Dialog } from 'primeng/dialog';
import { ConfirmationService, MessageService, PrimeTemplate } from 'primeng/api';
import { CriteriaService } from '../../core/services/criteria.service';
import { MarchTypeService } from '../../core/services/march-type.service';
import {
  CriteriaCreate,
  CriteriaOut,
  CriteriaUpdate,
  MarchType,
} from '../../core/models';

@Component({
  selector: 'app-barem',
  imports: [
    ReactiveFormsModule,
    FormsModule,
    DecimalPipe,
    TableModule,
    Button,
    InputText,
    Textarea,
    InputNumber,
    Select,
    SelectButton,
    ToggleSwitch,
    Tag,
    Dialog,
    PrimeTemplate,
  ],
  templateUrl: './barem.html',
  styleUrl: './barem.scss',
})
export class Barem {
  private readonly api = inject(CriteriaService);
  readonly marchTypes = inject(MarchTypeService);
  private readonly fb = inject(FormBuilder);
  private readonly confirm = inject(ConfirmationService);
  private readonly messages = inject(MessageService);

  readonly items = signal<CriteriaOut[]>([]);
  readonly loading = signal(false);

  // Bộ lọc
  readonly filterMarch = signal<string | null>(null);
  readonly activeOnly = signal(true);

  readonly marchFilterOptions = computed(() => [
    { label: 'Tất cả', value: null as string | null },
    ...this.marchTypes.options(),
  ]);

  // Dialog
  readonly dialogVisible = signal(false);
  readonly saving = signal(false);
  readonly editingId = signal<number | null>(null);

  readonly marchTypeOptions = computed(() => [
    ...this.marchTypes.options(),
    { label: 'Tất cả', value: null as MarchType },
  ]);

  readonly totalWeight = computed(() =>
    this.items().reduce((sum, c) => sum + (c.is_active ? c.weight : 0), 0),
  );

  readonly form = this.fb.nonNullable.group({
    content: ['', [Validators.required]],
    action: ['', [Validators.required, Validators.maxLength(100)]],
    category: ['', [Validators.required, Validators.maxLength(50)]],
    weight: this.fb.control<number>(5, [Validators.required, Validators.min(0.01)]),
    march_type: [null as MarchType],
    is_active: [true],
  });

  readonly marchLabel = (v: string | null) => this.marchTypes.label(v);

  constructor() {
    this.marchTypes.ensureLoaded();
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api
      .list(this.filterMarch(), this.activeOnly())
      .subscribe({
        next: (res) => {
          this.items.set(res);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }

  onFilterMarch(v: string | null): void {
    this.filterMarch.set(v);
    this.load();
  }
  onToggleActive(v: boolean): void {
    this.activeOnly.set(v);
    this.load();
  }

  openCreate(): void {
    this.editingId.set(null);
    this.form.reset({
      content: '',
      action: '',
      category: '',
      weight: 5,
      march_type: null,
      is_active: true,
    });
    this.dialogVisible.set(true);
  }

  openEdit(c: CriteriaOut): void {
    this.editingId.set(c.id);
    this.form.reset({
      content: c.content,
      action: c.action,
      category: c.category,
      weight: c.weight,
      march_type: c.march_type,
      is_active: c.is_active,
    });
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
      this.api.create(v as CriteriaCreate).subscribe({
        next: () => this.onSaved('Đã thêm tiêu chí.'),
        error: () => this.saving.set(false),
      });
    } else {
      this.api.update(id, v as CriteriaUpdate).subscribe({
        next: () => this.onSaved('Đã cập nhật tiêu chí.'),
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

  remove(c: CriteriaOut): void {
    this.confirm.confirm({
      header: 'Xác nhận xoá',
      message: `Xoá tiêu chí "${c.action}"?`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Xoá',
      rejectLabel: 'Huỷ',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => {
        this.api.remove(c.id).subscribe(() => {
          this.messages.add({
            severity: 'success',
            summary: 'Đã xoá',
            detail: 'Đã xoá tiêu chí.',
          });
          this.load();
        });
      },
    });
  }
}
