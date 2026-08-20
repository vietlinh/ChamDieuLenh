import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TableModule, TableLazyLoadEvent } from 'primeng/table';
import { Button } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { InputNumber } from 'primeng/inputnumber';
import { Select } from 'primeng/select';
import { Tag } from 'primeng/tag';
import { Dialog } from 'primeng/dialog';
import { IconField } from 'primeng/iconfield';
import { InputIcon } from 'primeng/inputicon';
import { Chip } from 'primeng/chip';
import { ConfirmationService, MessageService, PrimeTemplate } from 'primeng/api';
import { CandidateService } from '../../core/services/candidate.service';
import { MiscService } from '../../core/services/misc.service';
import {
  CandidateCreate,
  CandidateOut,
  CandidateType,
  CandidateUpdate,
  Gender,
  SearchHistoryOut,
} from '../../core/models';
import {
  CANDIDATE_STATUS_LABELS,
  CANDIDATE_TYPE_LABELS,
  GENDER_LABELS,
  label,
} from '../../shared/labels';
import { ImportDialog } from './import-dialog';

@Component({
  selector: 'app-candidates',
  imports: [
    ReactiveFormsModule,
    TableModule,
    Button,
    InputText,
    InputNumber,
    Select,
    Tag,
    Dialog,
    IconField,
    InputIcon,
    Chip,
    ImportDialog,
    PrimeTemplate,
  ],
  templateUrl: './candidates.html',
  styleUrl: './candidates.scss',
})
export class Candidates {
  private readonly api = inject(CandidateService);
  private readonly misc = inject(MiscService);
  private readonly fb = inject(FormBuilder);
  private readonly confirm = inject(ConfirmationService);
  private readonly messages = inject(MessageService);

  private static readonly SEARCH_SCREEN = 'candidates';

  /** Lịch sử từ khóa tìm kiếm của người dùng (UC-18). */
  readonly searchHistory = signal<SearchHistoryOut[]>([]);

  readonly items = signal<CandidateOut[]>([]);
  readonly total = signal(0);
  readonly loading = signal(false);
  readonly rows = 10;
  private lastEvent: TableLazyLoadEvent | null = null;

  searchTerm = '';
  private searchDebounce?: ReturnType<typeof setTimeout>;

  // Dialog tạo/sửa
  readonly dialogVisible = signal(false);
  readonly saving = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly importVisible = signal(false);

  readonly genderOptions = [
    { label: 'Nam', value: 'male' as Gender },
    { label: 'Nữ', value: 'female' as Gender },
    { label: 'Khác', value: 'other' as Gender },
  ];
  readonly typeOptions = [
    { label: 'Chiến sĩ', value: 'soldier' as CandidateType },
    { label: 'Sĩ quan', value: 'officer' as CandidateType },
  ];
  readonly statusOptions = [
    { label: 'Đang hoạt động', value: 'active' },
    { label: 'Ngừng', value: 'inactive' },
  ];

  readonly form = this.fb.nonNullable.group({
    candidate_code: ['', [Validators.required, Validators.maxLength(30)]],
    unit: ['', [Validators.required, Validators.maxLength(100)]],
    candidate_type: ['soldier' as CandidateType, [Validators.required]],
    status: ['active'],
    full_name: ['', [Validators.required, Validators.maxLength(100)]],
    gender: ['male' as Gender, [Validators.required]],
    age: this.fb.control<number | null>(null),
    rank: [''],
    service_year: this.fb.control<number | null>(null),
    position_title: [''],
  });

  readonly typeLabel = (v: string) => label(CANDIDATE_TYPE_LABELS, v);
  readonly genderLabel = (v: string) => label(GENDER_LABELS, v);
  readonly statusLabel = (v: string) => label(CANDIDATE_STATUS_LABELS, v);

  constructor() {
    this.loadSearchHistory();
  }

  loadLazy(event: TableLazyLoadEvent): void {
    this.lastEvent = event;
    this.loading.set(true);
    const skip = event.first ?? 0;
    const limit = event.rows ?? this.rows;
    this.api.list(this.searchTerm, skip, limit).subscribe({
      next: (res) => {
        this.items.set(res.items);
        this.total.set(res.total);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  onSearchChange(value: string): void {
    this.searchTerm = value;
    clearTimeout(this.searchDebounce);
    this.searchDebounce = setTimeout(() => {
      this.loadLazy({ ...this.lastEvent, first: 0, rows: this.rows });
      this.rememberKeyword(value);
    }, 350);
  }

  // ----- Lịch sử tìm kiếm (UC-18) -----
  private rememberKeyword(value: string): void {
    const keyword = value.trim();
    if (keyword.length < 2) return;
    this.misc.saveKeyword(keyword, Candidates.SEARCH_SCREEN).subscribe({
      next: () => this.loadSearchHistory(),
      error: () => {},
    });
  }

  loadSearchHistory(): void {
    this.misc.searchHistory(Candidates.SEARCH_SCREEN).subscribe({
      next: (res) => this.searchHistory.set(res),
      error: () => {},
    });
  }

  applyHistoryKeyword(h: SearchHistoryOut): void {
    this.searchTerm = h.keyword;
    this.loadLazy({ ...this.lastEvent, first: 0, rows: this.rows });
  }

  removeHistoryKeyword(h: SearchHistoryOut, event: Event): void {
    event.stopPropagation();
    this.misc.deleteKeyword(h.id).subscribe(() => this.loadSearchHistory());
  }

  clearSearchHistory(): void {
    this.misc.clearHistory(Candidates.SEARCH_SCREEN).subscribe(() => this.searchHistory.set([]));
  }

  reload(): void {
    this.loadLazy(this.lastEvent ?? { first: 0, rows: this.rows });
  }

  openCreate(): void {
    this.editingId.set(null);
    this.form.reset({
      candidate_code: '',
      unit: '',
      candidate_type: 'soldier',
      status: 'active',
      full_name: '',
      gender: 'male',
      age: null,
      rank: '',
      service_year: null,
      position_title: '',
    });
    this.form.controls.candidate_code.enable();
    this.form.controls.candidate_type.enable();
    this.dialogVisible.set(true);
  }

  openEdit(c: CandidateOut): void {
    this.editingId.set(c.id);
    this.form.reset({
      candidate_code: c.candidate_code,
      unit: c.unit,
      candidate_type: c.candidate_type,
      status: c.status,
      full_name: c.full_name,
      gender: c.gender,
      age: c.age ?? null,
      rank: c.rank ?? '',
      service_year: c.service_year ?? null,
      position_title: c.position_title ?? '',
    });
    // Mã & loại không được sửa khi cập nhật
    this.form.controls.candidate_code.disable();
    this.form.controls.candidate_type.disable();
    this.dialogVisible.set(true);
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.saving.set(true);

    const person = {
      full_name: v.full_name,
      gender: v.gender,
      age: v.age,
      rank: v.rank || null,
    };

    const id = this.editingId();
    if (id == null) {
      const payload: CandidateCreate = {
        candidate_code: v.candidate_code,
        unit: v.unit,
        candidate_type: v.candidate_type,
        person,
        soldier:
          v.candidate_type === 'soldier' ? { service_year: v.service_year } : null,
        officer:
          v.candidate_type === 'officer'
            ? { position_title: v.position_title || null }
            : null,
      };
      this.api.create(payload).subscribe({
        next: () => this.onSaved('Đã thêm thí sinh.'),
        error: () => this.saving.set(false),
      });
    } else {
      const payload: CandidateUpdate = {
        unit: v.unit,
        status: v.status as 'active' | 'inactive',
        person,
        soldier:
          v.candidate_type === 'soldier' ? { service_year: v.service_year } : null,
        officer:
          v.candidate_type === 'officer'
            ? { position_title: v.position_title || null }
            : null,
      };
      this.api.update(id, payload).subscribe({
        next: () => this.onSaved('Đã cập nhật thí sinh.'),
        error: () => this.saving.set(false),
      });
    }
  }

  private onSaved(detail: string): void {
    this.saving.set(false);
    this.dialogVisible.set(false);
    this.messages.add({ severity: 'success', summary: 'Thành công', detail });
    this.reload();
  }

  remove(c: CandidateOut): void {
    this.confirm.confirm({
      header: 'Xác nhận xoá',
      message: `Xoá thí sinh "${c.full_name}" (${c.candidate_code})?`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Xoá',
      rejectLabel: 'Huỷ',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => {
        this.api.remove(c.id).subscribe(() => {
          this.messages.add({
            severity: 'success',
            summary: 'Đã xoá',
            detail: 'Đã xoá thí sinh.',
          });
          this.reload();
        });
      },
    });
  }

  onImported(): void {
    this.importVisible.set(false);
    this.reload();
  }
}
