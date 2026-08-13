import { Component, inject, OnInit, computed, signal, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { EditPasswordModal } from '../edit-password-modal/edit-password-modal';
import { EditProfileModal } from '../edit-profile-modal/edit-profile-modal';
import { AuthService } from '../../../../core/services/auth-service';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import { AuthApiService } from '../../../auth/services/auth-api';
import { MessageService } from 'primeng/api';
import { finalize } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';

import { RouterLink } from '@angular/router';

export interface UserProfile {
  fullName: string;
  companyName: string;
  email: string;
  mobileNumber: string;
  addressLine: string;
  city: string;
  province: string;
  address: string;
}

@Component({
  selector: 'app-user-page',
  imports: [
    CommonModule,
    RouterLink,
    ButtonModule,
    InputTextModule,
    MessageModule,
    ReactiveFormsModule,
    EditPasswordModal,
    EditProfileModal,
  ],
  templateUrl: './user-page.html',
  styleUrl: './user-page.scss',
})
export class UserPage implements OnInit {
  private titleService = inject(Title);
  protected authService = inject(AuthService);
  protected brandThemeService = inject(BrandThemeService);
  private authApi = inject(AuthApiService);
  private messageService = inject(MessageService);

  user = this.authService.currentUser;

  constructor() {
    effect(() => {
      const u = this.user();
      const brand = this.brandThemeService.companyName();
      const userName = u ? `${u.firstName || ''} ${u.lastName || ''}`.trim() : '';
      this.titleService.setTitle(`${userName || 'User Profile'} | ${brand}`);
    });
  }

  profile = computed<UserProfile | null>(() => {
    const u = this.user();
    if (!u) return null;

    return {
      fullName: `${u.firstName} ${u.lastName}`,
      companyName: u.customerProfile?.companyName || 'N/A',
      email: u.email,
      mobileNumber: u.contactNo || 'N/A',
      addressLine: u.customerProfile?.shippingAddress?.addressLine || '',
      city: u.customerProfile?.shippingAddress?.cityMunicipality || '',
      province: u.customerProfile?.shippingAddress?.province || '',
      address:
        [
          u.customerProfile?.shippingAddress?.addressLine,
          u.customerProfile?.shippingAddress?.cityMunicipality,
          u.customerProfile?.shippingAddress?.province,
        ]
          .filter(Boolean)
          .join(', ') || 'N/A',
    };
  });

  showEditProfile = false;
  showChangePassword = false;

  // Email verification state
  sendingVerification = signal(false);
  verificationSent = signal(false);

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

  onEditProfile(): void {
    this.showEditProfile = true;
  }
  onChangePassword(): void {
    this.showChangePassword = true;
  }

  onProfileSaved(updated: UserProfile): void {
    const u = this.user();
    if (!u) return;

    this.authService
      .updateProfile(u.id, {
        firstName: updated.fullName.split(' ')[0] || '',
        lastName: updated.fullName.split(' ').slice(1).join(' ') || '',
        companyName: updated.companyName,
        contactNo: updated.mobileNumber != null ? String(updated.mobileNumber) : null,
        addressLine: updated.addressLine,
        cityMunicipality: updated.city,
        province: updated.province,
      })
      .subscribe({
        next: () => {
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Profile has been updated successfully.',
          });
        },
        error: (err: HttpErrorResponse) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to update profile. Please try again.',
          });
          console.error('Profile update failed', err);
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
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Two-factor authentication disabled.',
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

  onSendVerification(): void {
    if (this.sendingVerification() || this.verificationSent()) return;
    this.sendingVerification.set(true);
    const frontendUrl = window.location.origin;
    this.authApi
      .sendVerification(frontendUrl)
      .pipe(finalize(() => this.sendingVerification.set(false)))
      .subscribe({
        next: () => {
          this.verificationSent.set(true);
          this.messageService.add({
            severity: 'success',
            summary: 'Verification email sent',
            detail: 'Check your inbox and click the link to verify your email address.',
          });
        },
        error: () => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to send verification email. Please try again.',
          });
        },
      });
  }

  ngOnInit() {
    const u = this.user();
    const brand = this.brandThemeService.companyName();
    const userName = u ? `${u.firstName || ''} ${u.lastName || ''}`.trim() : '';
    this.titleService.setTitle(`${userName || 'User Profile'} | ${brand}`);
  }
}
