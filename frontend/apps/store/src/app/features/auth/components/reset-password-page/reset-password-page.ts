import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { AuthApiService } from '../../services/auth-api';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { PasswordModule } from 'primeng/password';
import { Message } from 'primeng/message';
import { ProgressSpinner } from 'primeng/progressspinner';
import { FormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';

@Component({
  selector: 'app-reset-password-page',
  imports: [RouterModule, ButtonModule, PasswordModule, Message, ProgressSpinner, FormsModule],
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

  token = '';
  tokenState: 'pending' | 'validating' | 'valid' | 'invalid' | 'expired' = 'pending';
  isSubmitting = false;
  submitted = false;

  constructor() {
    this.titleService.setTitle('Reset Password');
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
      error: (err) => {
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
      }
    });
  }

  onSubmit(password: string) {
    this.submitted = true;
    if (!password) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Password Required',
        detail: 'Enter a new password before submitting the reset request.',
      });
      return;
    }

    this.isSubmitting = true;
    this.authApi.resetPassword(this.token, password).subscribe({
      next: () => {
        this.router.navigate(['/auth/login'], { queryParams: { toast: 'password-reset' } });
      },
      error: () => {
        this.isSubmitting = false;
        this.tokenState = 'invalid';
        this.messageService.add({
          severity: 'error',
          summary: 'Password Reset Failed',
          detail: 'We could not reset your password. Please request a new reset link and try again.',
        });
        this.cdr.markForCheck();
      }
    });
  }
}
