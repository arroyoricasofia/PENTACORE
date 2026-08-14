import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { PasswordModule } from 'primeng/password';
import { DividerModule } from 'primeng/divider';
import { MessageModule } from 'primeng/message';
import { InputTextModule } from 'primeng/inputtext';
import { AuthService } from '../../../../core/services/auth-service';
import { finalize } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

function passwordMatchValidator(control: AbstractControl): ValidationErrors | null {
  const newPassword = control.get('newPassword')?.value;
  const confirmPassword = control.get('confirmPassword')?.value;
  if (newPassword && confirmPassword && newPassword !== confirmPassword) {
    control.get('confirmPassword')?.setErrors({ passwordMismatch: true });
    return { passwordMismatch: true };
  }
  return null;
}

@Component({
  selector: 'app-settings-page',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ButtonModule,
    PasswordModule,
    DividerModule,
    MessageModule,
    InputTextModule,
  ],
  templateUrl: './settings-page.html',
  styleUrl: './settings-page.scss',
})
export class SettingsPage implements OnInit {
  private titleService = inject(Title);
  private fb = inject(FormBuilder);
  protected authService = inject(AuthService);
  protected readonly brandThemeService = inject(BrandThemeService);

  isLoading = signal(false);
  statusMessage = signal<{ severity: 'success' | 'error'; text: string } | null>(null);

  // 2FA state
  twoFaStep = signal<'idle' | 'setup-qr' | 'setup-confirm' | 'recovery-codes' | 'disable'>('idle');
  twoFaQrCode = signal<string | null>(null);
  twoFaRecoveryCodes = signal<string[]>([]);
  twoFaLoading = signal(false);
  twoFaError = signal<string | null>(null);

  readonly setupCodeControl = new FormControl<string>('', [
    Validators.required,
    Validators.minLength(6),
    Validators.maxLength(6),
  ]);

  readonly disableCodeControl = new FormControl<string>('', [
    Validators.required,
    Validators.minLength(6),
    Validators.maxLength(6),
  ]);

  ngOnInit(): void {
    this.titleService.setTitle(`Settings | ${this.brandThemeService.companyName()}`);
  }

  activeSection = 'profile';

  readonly navItems = [
    { key: 'profile', label: 'My Profile' },
    { key: 'password', label: 'Change Password' },
    { key: 'security', label: 'Security' },
  ];

  passwordForm: FormGroup = this.fb.group(
    {
      currentPassword: ['', Validators.required],
      newPassword: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', Validators.required],
    },
    { validators: passwordMatchValidator }
  );

  get currentPassword() {
    return this.passwordForm.get('currentPassword');
  }
  get newPassword() {
    return this.passwordForm.get('newPassword');
  }
  get confirmPassword() {
    return this.passwordForm.get('confirmPassword');
  }

  onSavePassword(): void {
    this.passwordForm.markAllAsTouched();
    if (this.passwordForm.invalid) return;

    this.isLoading.set(true);
    this.statusMessage.set(null);

    const { currentPassword, newPassword, confirmPassword } = this.passwordForm.value;

    this.authService
      .changePassword({
        password: currentPassword,
        newPassword,
        confirmPassword,
      })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: () => {
          this.statusMessage.set({
            severity: 'success',
            text: 'Password updated successfully.',
          });
          this.passwordForm.reset();
        },
        error: (err: HttpErrorResponse) => {
          let errorMessage = 'Failed to update password. Please try again.';
          if (typeof err.error === 'string') {
            errorMessage = err.error;
          } else if (err.error?.message) {
            errorMessage = err.error.message;
          } else if (err.message) {
            errorMessage = err.message;
          }
          this.statusMessage.set({
            severity: 'error',
            text: errorMessage,
          });
        },
      });
  }

  onBeginSetup(): void {
    this.twoFaLoading.set(true);
    this.twoFaError.set(null);
    this.authService
      .setupTwoFactor()
      .pipe(finalize(() => this.twoFaLoading.set(false)))
      .subscribe({
        next: ({ qrCodeDataUrl }) => {
          this.twoFaQrCode.set(qrCodeDataUrl);
          this.twoFaStep.set('setup-qr');
        },
        error: () => this.twoFaError.set('Failed to start 2FA setup. Please try again.'),
      });
  }

  onConfirmSetup(): void {
    if (this.setupCodeControl.invalid) {
      this.setupCodeControl.markAsTouched();
      return;
    }
    this.twoFaLoading.set(true);
    this.twoFaError.set(null);
    this.authService
      .confirmTwoFactorSetup(this.setupCodeControl.value!)
      .pipe(finalize(() => this.twoFaLoading.set(false)))
      .subscribe({
        next: ({ recoveryCodes }) => {
          this.twoFaRecoveryCodes.set(recoveryCodes);
          this.twoFaStep.set('recovery-codes');
          this.setupCodeControl.reset();
          this.authService.checkAuth().subscribe();
        },
        error: (err: HttpErrorResponse) =>
          this.twoFaError.set(err.error?.message || 'Invalid code. Please scan the QR code again.'),
      });
  }

  onShowDisable(): void {
    this.twoFaStep.set('disable');
    this.twoFaError.set(null);
    this.disableCodeControl.reset();
  }

  onConfirmDisable(): void {
    if (this.disableCodeControl.invalid) {
      this.disableCodeControl.markAsTouched();
      return;
    }
    this.twoFaLoading.set(true);
    this.twoFaError.set(null);
    this.authService
      .disableTwoFactor(this.disableCodeControl.value!)
      .pipe(finalize(() => this.twoFaLoading.set(false)))
      .subscribe({
        next: () => {
          this.twoFaStep.set('idle');
          this.disableCodeControl.reset();
          this.statusMessage.set({
            severity: 'success',
            text: 'Two-factor authentication has been disabled.',
          });
          this.authService.checkAuth().subscribe();
        },
        error: (err: HttpErrorResponse) =>
          this.twoFaError.set(err.error?.message || 'Invalid code. Please try again.'),
      });
  }

  onSetupDone(): void {
    this.twoFaStep.set('idle');
    this.twoFaQrCode.set(null);
    this.twoFaRecoveryCodes.set([]);
  }
}
