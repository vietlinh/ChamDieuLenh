import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { InputText } from 'primeng/inputtext';
import { Password } from 'primeng/password';
import { Button } from 'primeng/button';
import { Message } from 'primeng/message';
import { Select } from 'primeng/select';
import { InputNumber } from 'primeng/inputnumber';
import { AuthService } from '../../core/services/auth.service';
import { Gender } from '../../core/models';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, InputText, Password, Button, Message, Select, InputNumber],
  templateUrl: './register.html',
  styleUrl: './login.scss',
})
export class Register {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly errorMsg = signal<string | null>(null);
  readonly successMsg = signal<string | null>(null);

  readonly genderOptions = [
    { label: 'Nam', value: 'male' as Gender },
    { label: 'Nữ', value: 'female' as Gender },
    { label: 'Khác', value: 'other' as Gender },
  ];

  readonly form = this.fb.nonNullable.group({
    username: ['', [Validators.required, Validators.minLength(3)]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    confirmPassword: ['', [Validators.required]],
    full_name: ['', [Validators.required]],
    gender: ['male' as Gender, [Validators.required]],
    age: [null as number | null],
    rank: [''],
    insignia: [''],
  });

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    if (v.password !== v.confirmPassword) {
      this.errorMsg.set('Xác nhận mật khẩu không khớp.');
      return;
    }
    this.loading.set(true);
    this.errorMsg.set(null);
    this.auth
      .register({
        username: v.username,
        password: v.password,
        person: {
          full_name: v.full_name,
          gender: v.gender,
          age: v.age || null,
          rank: v.rank || null,
          insignia: v.insignia || null,
        },
      })
      .subscribe({
        next: () => {
          this.loading.set(false);
          this.successMsg.set('Đăng ký thành công! Đang chuyển về trang đăng nhập…');
          setTimeout(() => this.router.navigate(['/login']), 1500);
        },
        error: (err) => {
          this.loading.set(false);
          this.errorMsg.set(err?.error?.detail ?? 'Đăng ký thất bại. Kiểm tra lại thông tin.');
        },
      });
  }
}
