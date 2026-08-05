import { Title } from '@angular/platform-browser';
import { Component, inject, signal, OnInit } from '@angular/core';
import {
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { PasswordModule } from 'primeng/password';
import { MessageModule } from 'primeng/message';
import { Checkbox } from 'primeng/checkbox';
import { AuthService } from '../../../../core/services/auth-service';
import { AuthApiService } from '../../services/auth-api';
import { HttpErrorResponse } from '@angular/common/http';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-login-page',
  imports: [
    ReactiveFormsModule,
    ButtonModule,
    InputTextModule,
    PasswordModule,
    MessageModule,
    Checkbox,
  ],
  templateUrl: './login-page.html',
  styleUrl: './login-page.scss',
})
export class LoginPage implements OnInit {
  private titleService = inject(Title);
  private router = inject(Router);
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private authApi = inject(AuthApiService);
  protected brandThemeService = inject(BrandThemeService);

  ngOnInit(): void {
    this.titleService.setTitle(`Login | ${this.brandThemeService.companyName()}`);
  }

  loading = signal(false);
  serverError = signal<string | null>(null);

  /** 'login' = show credentials form, 'check-inbox' = email sent, awaiting click */
  view = signal<'login' | 'check-inbox'>('login');

  /** Email of the user who needs to verify, retained for the resend button */
  pendingEmail = signal<string | null>(null);

  resending = signal(false);
  resendSuccess = signal(false);

  form: FormGroup<{
    email: FormControl<string>;
    password: FormControl<string>;
    rememberMe: FormControl<boolean>;
  }> = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
    rememberMe: [false],
  });

  get emailControl(): FormControl<string> {
    return this.form.controls.email;
  }
  get passwordControl(): FormControl<string> {
    return this.form.controls.password;
  }

  onLogin(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    this.loading.set(true);
    this.serverError.set(null);

    const { email, password, rememberMe } = this.form.getRawValue();

    this.auth.login({ email, password, rememberMe }).subscribe({
      next: res => {
        this.loading.set(false);
        if ('requiresEmailVerification' in res && res.requiresEmailVerification) {
          this.pendingEmail.set(email);
          this.view.set('check-inbox');
        } else if ('requiresTwoFactor' in res && res.requiresTwoFactor) {
          this.router.navigate(['/auth/two-factor']);
        } else {
          this.router.navigate(['/']);
        }
      },
      error: (err: HttpErrorResponse) => {
        this.loading.set(false);
        const errorMessage = err.error?.message || 'Invalid email or password. Please try again.';
        this.serverError.set(errorMessage);
      },
    });
  }

  onResend(): void {
    const email = this.pendingEmail();
    if (!email || this.resending()) return;

    this.resending.set(true);
    this.resendSuccess.set(false);
    this.authApi.resendVerification(email).subscribe({
      next: () => {
        this.resending.set(false);
        this.resendSuccess.set(true);
      },
      error: () => {
        this.resending.set(false);
        this.resendSuccess.set(true); // Silently succeed on frontend too
      },
    });
  }

  backToLogin(): void {
    this.view.set('login');
    this.pendingEmail.set(null);
    this.resendSuccess.set(false);
    this.serverError.set(null);
    this.form.reset();
  }
}
