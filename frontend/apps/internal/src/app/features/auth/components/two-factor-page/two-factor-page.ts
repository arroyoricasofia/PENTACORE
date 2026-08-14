import { Component, inject, signal, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import {
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { AuthService } from '../../../../core/services/auth-service';
import { Message } from 'primeng/message';
import { Title } from '@angular/platform-browser';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-two-factor-page',
  standalone: true,
  imports: [ButtonModule, InputTextModule, Message, ReactiveFormsModule],
  templateUrl: './two-factor-page.html',
  styleUrls: ['./two-factor-page.scss'],
})
export class TwoFactorPage implements OnInit {
  private router = inject(Router);
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private title = inject(Title);
  protected brandThemeService = inject(BrandThemeService);

  loading = signal(false);
  serverError = signal<string | null>(null);
  useRecoveryCode = signal(false);

  codeForm: FormGroup<{ code: FormControl<string> }> = this.fb.nonNullable.group({
    code: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(6)]],
  });

  recoveryForm: FormGroup<{ recoveryCode: FormControl<string> }> = this.fb.nonNullable.group({
    recoveryCode: ['', [Validators.required]],
  });

  get codeControl(): FormControl<string> {
    return this.codeForm.controls.code;
  }
  get recoveryCodeControl(): FormControl<string> {
    return this.recoveryForm.controls.recoveryCode;
  }

  ngOnInit(): void {
    this.title.setTitle(`Two-Factor Authentication │ ${this.brandThemeService.companyName()}`);
  }

  toggleMode(): void {
    this.useRecoveryCode.update(v => !v);
    this.serverError.set(null);
    this.codeForm.reset();
    this.recoveryForm.reset();
  }

  onSubmit(): void {
    this.serverError.set(null);
    if (this.useRecoveryCode()) {
      this.submitRecovery();
    } else {
      this.submitCode();
    }
  }

  private submitCode(): void {
    this.codeForm.markAllAsTouched();
    if (this.codeForm.invalid) return;
    this.loading.set(true);
    this.auth.twoFactorChallenge(this.codeForm.getRawValue().code).subscribe({
      next: () => {
        this.loading.set(false);
        this.router.navigate(['dashboard']);
      },
      error: err => {
        this.loading.set(false);
        this.serverError.set(err.error?.message || 'Invalid code. Please try again.');
      },
    });
  }

  private submitRecovery(): void {
    this.recoveryForm.markAllAsTouched();
    if (this.recoveryForm.invalid) return;
    this.loading.set(true);
    this.auth
      .twoFactorChallengeWithRecovery(this.recoveryForm.getRawValue().recoveryCode)
      .subscribe({
        next: () => {
          this.loading.set(false);
          this.router.navigate(['dashboard']);
        },
        error: err => {
          this.loading.set(false);
          this.serverError.set(err.error?.message || 'Invalid recovery code.');
        },
      });
  }
}
