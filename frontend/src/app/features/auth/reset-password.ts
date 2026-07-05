import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { InputText } from 'primeng/inputtext';
import { Password } from 'primeng/password';
import { Button } from 'primeng/button';
import { Message } from 'primeng/message';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-reset-password',
  imports: [ReactiveFormsModule, RouterLink, InputText, Password, Button, Message],
  templateUrl: './reset-password.html',
  styleUrl: './login.scss',
})
export class ResetPassword {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly errorMsg = signal<string | null>(null);
  readonly successMsg = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    username: ['', [Validators.required]],
    full_name: ['', [Validators.required]],
    new_password: ['', [Validators.required, Validators.minLength(6)]],
    confirmPassword: ['', [Validators.required]],
  });

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    if (v.new_password !== v.confirmPassword) {
      this.errorMsg.set('Xác nhận mật khẩu không khớp.');
      return;
    }
    this.loading.set(true);
    this.errorMsg.set(null);
    this.auth
      .resetPassword({
        username: v.username,
        full_name: v.full_name,
        new_password: v.new_password,
      })
      .subscribe({
        next: () => {
          this.loading.set(false);
          this.successMsg.set('Đặt lại mật khẩu thành công! Đang chuyển về trang đăng nhập…');
          setTimeout(() => this.router.navigate(['/login']), 1500);
        },
        error: (err) => {
          this.loading.set(false);
          this.errorMsg.set(
            err?.error?.detail ?? 'Không đặt lại được mật khẩu. Kiểm tra thông tin xác minh.',
          );
        },
      });
  }
}
