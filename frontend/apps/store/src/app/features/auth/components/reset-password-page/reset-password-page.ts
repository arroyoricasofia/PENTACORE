import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AuthApiService } from '../../services/auth-api';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { PasswordModule } from 'primeng/password';
import { Message } from 'primeng/message';
import { ProgressSpinner } from 'primeng/progressspinner';
import { FormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-reset-password-page',
  imports: [
    CommonModule,
    RouterModule,
    ButtonModule,
    PasswordModule,
    Message,
    ProgressSpinner,
    FormsModule,
  ],
  templateUrl: './reset-password-page.html',
  styleUrl: './reset-password-page.scss',
})
export class ResetPasswordPage implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private authApi = inject(AuthApiService);
  private messageService = inject(MessageService);
  private titleService = inject(Title);
  private cdr = inject(ChangeDetectorRef);
  protected brandThemeService = inject(BrandThemeService);

  token = '';
  tokenState: 'pending' | 'validating' | 'valid' | 'invalid' | 'expired' = 'pending';
  isSubmitting = false;
  submitted = false;

  newPassword = '';
  confirmPassword = '';

  constructor() {
    this.titleService.setTitle(`Reset Password | ${this.brandThemeService.companyName()}`);
  }

  ngOnInit() {
    this.token = this.route.snapshot.queryParamMap.get('token')!;
    if (!this.token) {
      this.tokenState = 'invalid';
    }
  }

  verifyLink(): void {
    this.tokenState = 'validating';
    this.authApi.validateResetToken(this.token).subscribe({
      next: () => {
        this.tokenState = 'valid';
        this.cdr.markForCheck();
      },
      error: err => {
        this.tokenState = err.status === 410 ? 'expired' : 'invalid';
        this.messageService.add({
          severity: err.status === 410 ? 'warn' : 'error',
          summary: err.status === 410 ? 'Reset Link Expired' : 'Invalid Reset Link',
          detail:
            err.error?.message ||
            (err.status === 410
              ? 'This password reset link has expired. Please request a new one.'
              : 'This password reset link is invalid or can no longer be used.'),
        });
        this.cdr.markForCheck();
      },
    });
  }

  get passwordStrengthLabel(): string {
    const val = this.newPassword || '';
    if (!val) return '';
    let score = 0;
    if (val.length >= 8) score++;
    if (/[A-Z]/.test(val)) score++;
    if (/[a-z]/.test(val)) score++;
    if (/[0-9]/.test(val)) score++;
    if (/[@$!%*?&]/.test(val)) score++;

    if (score < 3) return 'Weak';
    if (score < 5) return 'Medium';
    return 'Strong';
  }

  get passwordStrengthWidth(): string {
    const val = this.newPassword || '';
    if (!val) return '0%';
    let score = 0;
    if (val.length >= 8) score++;
    if (/[A-Z]/.test(val)) score++;
    if (/[a-z]/.test(val)) score++;
    if (/[0-9]/.test(val)) score++;
    if (/[@$!%*?&]/.test(val)) score++;

    return `${(score / 5) * 100}%`;
  }

  get passwordStrengthColor(): string {
    const label = this.passwordStrengthLabel;
    if (label === 'Weak') return 'var(--p-red-500)';
    if (label === 'Medium') return 'var(--p-orange-500)';
    if (label === 'Strong') return 'var(--p-green-500)';
    return 'transparent';
  }

  get hasMinLength(): boolean {
    return (this.newPassword || '').length >= 8;
  }

  get hasUppercase(): boolean {
    return /[A-Z]/.test(this.newPassword || '');
  }

  get hasLowercase(): boolean {
    return /[a-z]/.test(this.newPassword || '');
  }

  get hasNumber(): boolean {
    return /[0-9]/.test(this.newPassword || '');
  }

  get hasSpecialChar(): boolean {
    return /[@$!%*?&]/.test(this.newPassword || '');
  }

  passwordPatternValid(): boolean {
    return /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]*$/.test(
      this.newPassword
    );
  }

  onSubmit() {
    this.submitted = true;
    if (!this.newPassword) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Password Required',
        detail: 'Enter a new password before submitting the reset request.',
      });
      return;
    }

    if (this.newPassword !== this.confirmPassword) {
      return;
    }

    if (this.newPassword.length < 8 || !this.passwordPatternValid()) {
      return;
    }

    this.isSubmitting = true;
    this.authApi.resetPassword(this.token, this.newPassword).subscribe({
      next: () => {
        this.router.navigate(['/auth/login'], { queryParams: { toast: 'password-reset' } });
      },
      error: () => {
        this.isSubmitting = false;
        this.tokenState = 'invalid';
        this.messageService.add({
          severity: 'error',
          summary: 'Password Reset Failed',
          detail:
            'We could not reset your password. Please request a new reset link and try again.',
        });
        this.cdr.markForCheck();
      },
    });
  }
}
