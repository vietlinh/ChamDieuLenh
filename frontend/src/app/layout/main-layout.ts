import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MenuItem, MessageService } from 'primeng/api';
import { Menu } from 'primeng/menu';
import { Avatar } from 'primeng/avatar';
import { Button } from 'primeng/button';
import { Badge } from 'primeng/badge';
import { Dialog } from 'primeng/dialog';
import { Password } from 'primeng/password';
import { Tooltip } from 'primeng/tooltip';
import { AuthService } from '../core/services/auth.service';

interface NavItem {
  label: string;
  icon: string;
  route: string;
}

@Component({
  selector: 'app-main-layout',
  imports: [
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    ReactiveFormsModule,
    Menu,
    Avatar,
    Button,
    Badge,
    Dialog,
    Password,
    Tooltip,
  ],
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.scss',
})
export class MainLayout {
  private readonly fb = inject(FormBuilder);
  private readonly messages = inject(MessageService);
  readonly auth = inject(AuthService);

  readonly sidebarCollapsed = signal(false);
  readonly pwdDialogVisible = signal(false);
  readonly pwdSaving = signal(false);

  readonly navItems: NavItem[] = [
    { label: 'Tổng quan', icon: 'pi pi-home', route: '/dashboard' },
    { label: 'Thí sinh', icon: 'pi pi-users', route: '/candidates' },
    { label: 'Barem tiêu chí', icon: 'pi pi-sliders-h', route: '/barem' },
    { label: 'Chấm điểm', icon: 'pi pi-video', route: '/scoring' },
    { label: 'Lịch sử & Kết quả', icon: 'pi pi-history', route: '/sessions' },
  ];

  readonly userMenu: MenuItem[] = [
    {
      label: 'Đổi mật khẩu',
      icon: 'pi pi-key',
      command: () => this.openPwdDialog(),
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
}
