import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { MenubarModule } from 'primeng/menubar';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';
import { AuthService } from '../../../../core/services/auth-service';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import { MessageService } from 'primeng/api';
import { Message } from 'primeng/message';
import { Password } from 'primeng/password';
import {Meta, Title} from '@angular/platform-browser';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    FormsModule,
    MenubarModule,
    InputTextModule,
    ButtonModule,
    CheckboxModule,
    DialogModule,
    Message,
    Password,
    ReactiveFormsModule,
  ],
  templateUrl: './login-page.html',
  styleUrl: './login-page.scss',
})
export class LoginPage implements OnInit {
  private titleService = inject(Title);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  protected brandThemeService = inject(BrandThemeService);
  private fb = inject(FormBuilder);
  private messageService = inject(MessageService);
  protected auth = inject(AuthService);
  private metaService: Meta = inject(Meta);

  loading = signal(false);
  serverError = signal<string | null>(null);
  oauthError = signal<{ provider: string; message: string } | null>(null);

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
    if (this.form.invalid) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Login Details Required',
        detail: 'Enter a valid email address and password before logging in.',
      });
      return;
    }

    this.loading.set(true);
    this.serverError.set(null);
    this.oauthError.set(null);

    this.auth.login(this.form.getRawValue()).subscribe({
      next: res => {
        this.loading.set(false);
        if ('requiresTwoFactor' in res && res.requiresTwoFactor) {
          this.router.navigate(['/auth/two-factor']);
        } else {
          this.router.navigate(['/']);
        }
        this.messageService.add({
          severity: 'success',
          summary: 'Login Successful',
          detail: 'Welcome back to Pentacore.',
        });
        void this.router.navigate(['/']);
      },

      error: err => {
        this.loading.set(false);
        const code: string | undefined = err.error?.code;

        // Specific handling for OAuth-only accounts
        if (code === 'E_OAUTH_ACCOUNT') {
          const provider: string = err.error?.provider ?? 'social';
          const message: string = err.error?.error ?? 'This account uses social login.';
          this.oauthError.set({ provider, message });
          return;
        }

        const serverMessage = err.error?.error || err.error?.message;
        const debugInfo = err.error?.debug;
        const detail = debugInfo
          ? `${serverMessage} (${debugInfo})`
          : serverMessage || 'An error occurred. Please try again.';
        this.serverError.set(detail);
        this.messageService.add({
          severity: 'error',
          summary: 'Invalid email or password',
          detail,
        });
      },
    });
  }

  ngOnInit() {
    this.titleService.setTitle(`Login | ${this.brandThemeService.companyName()}`);
    this.metaService.updateTag({ name: 'robots', content: 'noindex, nofollow' });
    if (this.route.snapshot.queryParamMap.get('toast') === 'password-reset') {
      this.messageService.add({
        severity: 'success',
        summary: 'Password Reset Successful',
        detail: 'Your password has been updated. You can now log in.',
      });
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { toast: null },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    }
  }
}
