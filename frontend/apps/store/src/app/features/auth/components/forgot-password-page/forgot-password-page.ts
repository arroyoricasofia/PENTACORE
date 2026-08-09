import { Component, inject, signal } from '@angular/core';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { Message } from 'primeng/message';
import { AuthApiService } from '../../services/auth-api';
import { MessageService } from 'primeng/api';
import { Title } from '@angular/platform-browser';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-forgot-password-page',
  imports: [ReactiveFormsModule, RouterModule, ButtonModule, InputTextModule, Message],
  templateUrl: './forgot-password-page.html',
  styleUrl: './forgot-password-page.scss',
})
export class ForgotPasswordPage {
  private titleService = inject(Title);
  private fb = inject(FormBuilder);
  private authApi = inject(AuthApiService);
  private messageService = inject(MessageService);
  protected brandThemeService = inject(BrandThemeService);

  loading = signal(false);
  sent = signal(false);

  readonly emailControl: FormControl<string> = this.fb.nonNullable.control('', [
    Validators.required,
    Validators.email,
  ]);

  constructor() {
    this.titleService.setTitle(`Forgot Password | ${this.brandThemeService.companyName()}`);
  }

  onSubmit(): void {
    this.emailControl.markAsTouched();
    if (this.emailControl.invalid) return;

    this.loading.set(true);
    this.authApi.sendResetPasswordEmail(this.emailControl.value).subscribe({
      next: () => {
        this.loading.set(false);
        this.sent.set(true);
      },
      error: () => {
        this.loading.set(false);
        // Only fires on network-level failures; backend silently succeeds to prevent email enumeration.
        this.messageService.add({
          severity: 'error',
          summary: 'Request Failed',
          detail: 'Unable to send the reset email. Please try again later.',
        });
      },
    });
  }
}
