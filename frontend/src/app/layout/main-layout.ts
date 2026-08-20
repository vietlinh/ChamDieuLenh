import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MenuItem, MessageService, PrimeTemplate } from 'primeng/api';
import { Menu } from 'primeng/menu';
import { Avatar } from 'primeng/avatar';
import { Button } from 'primeng/button';
import { Badge } from 'primeng/badge';
import { Dialog } from 'primeng/dialog';
import { Password } from 'primeng/password';
import { Tooltip } from 'primeng/tooltip';
import { Textarea } from 'primeng/textarea';
import { Rating } from 'primeng/rating';
import { AuthService } from '../core/services/auth.service';
import { MiscService } from '../core/services/misc.service';

interface NavItem {
  label: string;
  icon: string;
  route: string;
  adminOnly?: boolean;
}

@Component({
  selector: 'app-main-layout',
  imports: [
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    ReactiveFormsModule,
    FormsModule,
    Menu,
    Avatar,
    Button,
    Badge,
    Dialog,
    Password,
    Tooltip,
    Textarea,
    Rating,
    PrimeTemplate,
  ],
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.scss',
})
export class MainLayout {
  private readonly fb = inject(FormBuilder);
  private readonly messages = inject(MessageService);
  private readonly misc = inject(MiscService);
  readonly auth = inject(AuthService);

  readonly sidebarCollapsed = signal(false);
  readonly pwdDialogVisible = signal(false);
  readonly pwdSaving = signal(false);

  // Phản hồi người dùng (UC-24)
  readonly feedbackVisible = signal(false);
  readonly feedbackSaving = signal(false);
  feedbackContent = '';
  feedbackRating: number | null = null;

  private readonly allNavItems: NavItem[] = [
    { label: 'Tổng quan', icon: 'pi pi-home', route: '/dashboard' },
    { label: 'Thí sinh', icon: 'pi pi-users', route: '/candidates' },
    { label: 'Barem tiêu chí', icon: 'pi pi-sliders-h', route: '/barem' },
    { label: 'Loại động tác', icon: 'pi pi-list-check', route: '/march-types', adminOnly: true },
    { label: 'Chấm điểm', icon: 'pi pi-video', route: '/scoring' },
    { label: 'Lịch sử & Kết quả', icon: 'pi pi-history', route: '/sessions' },
    { label: 'Âm thanh', icon: 'pi pi-volume-up', route: '/audio', adminOnly: true },
    { label: 'Nhật ký & Xuất dữ liệu', icon: 'pi pi-database', route: '/logs', adminOnly: true },
  ];

  readonly navItems = computed(() =>
    this.allNavItems.filter((i) => !i.adminOnly || this.auth.isAdmin()),
  );

  readonly userMenu: MenuItem[] = [
    {
      label: 'Đổi mật khẩu',
      icon: 'pi pi-key',
      command: () => this.openPwdDialog(),
    },
    {
      label: 'Gửi phản hồi',
      icon: 'pi pi-comment',
      command: () => this.openFeedbackDialog(),
    },
    { separator: true },
    {
      label: 'Đăng xuất',
      icon: 'pi pi-sign-out',
      command: () => this.auth.logout(),
    },
  ];

  readonly pwdForm = this.fb.nonNullable.group({
    current_password: ['', [Validators.required]],
    new_password: ['', [Validators.required, Validators.minLength(6)]],
    confirm_password: ['', [Validators.required]],
  });

  get userInitial(): string {
    return this.auth.username().charAt(0).toUpperCase() || 'U';
  }

  toggleSidebar(): void {
    this.sidebarCollapsed.update((v) => !v);
  }

  openPwdDialog(): void {
    this.pwdForm.reset();
    this.pwdDialogVisible.set(true);
  }

  savePassword(): void {
    if (this.pwdForm.invalid) {
      this.pwdForm.markAllAsTouched();
      return;
    }
    const { current_password, new_password, confirm_password } =
      this.pwdForm.getRawValue();
    if (new_password !== confirm_password) {
      this.messages.add({
        severity: 'warn',
        summary: 'Không khớp',
        detail: 'Mật khẩu xác nhận không khớp.',
      });
      return;
    }
    this.pwdSaving.set(true);
    this.auth.changePassword({ current_password, new_password }).subscribe({
      next: () => {
        this.pwdSaving.set(false);
        this.pwdDialogVisible.set(false);
        this.messages.add({
          severity: 'success',
          summary: 'Thành công',
          detail: 'Đã đổi mật khẩu.',
        });
      },
      error: () => this.pwdSaving.set(false),
    });
  }

  openFeedbackDialog(): void {
    this.feedbackContent = '';
    this.feedbackRating = null;
    this.feedbackVisible.set(true);
  }

  sendFeedback(): void {
    const content = this.feedbackContent.trim();
    if (!content) {
      this.messages.add({
        severity: 'warn',
        summary: 'Thiếu nội dung',
        detail: 'Nhập nội dung phản hồi trước khi gửi.',
      });
      return;
    }
    this.feedbackSaving.set(true);
    this.misc.submitFeedback({ content, rating: this.feedbackRating }).subscribe({
      next: () => {
        this.feedbackSaving.set(false);
        this.feedbackVisible.set(false);
        this.messages.add({
          severity: 'success',
          summary: 'Cảm ơn bạn!',
          detail: 'Phản hồi đã được ghi nhận để cải tiến hệ thống.',
        });
      },
      error: () => this.feedbackSaving.set(false),
    });
  }
}
