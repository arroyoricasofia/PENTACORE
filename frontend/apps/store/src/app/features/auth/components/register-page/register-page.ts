import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
  AbstractControl,
  ValidationErrors,
} from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { MenubarModule } from 'primeng/menubar';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DividerModule } from 'primeng/divider';
import { DialogModule } from 'primeng/dialog';
import { AuthService } from '../../../../core/services/auth-service';
import { MessageService } from 'primeng/api';
import { Message } from 'primeng/message';
import { Password } from 'primeng/password';
import {Meta, Title} from '@angular/platform-browser';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-register-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    MenubarModule,
    InputTextModule,
    ButtonModule,
    CheckboxModule,
    DividerModule,
    DialogModule,
    Message,
    Password,
    ReactiveFormsModule,
  ],
  templateUrl: './register-page.html',
  styleUrl: './register-page.scss',
})
export class RegisterPage implements OnInit {
  private titleService = inject(Title);
  private router = inject(Router);
  private fb = inject(FormBuilder);
  private messageService = inject(MessageService);
  protected auth = inject(AuthService);
  protected brandThemeService = inject(BrandThemeService);
  private metaService: Meta = inject(Meta);

  step = signal<1 | 2>(1);
  loading = signal(false);
  serverError = signal<string | null>(null);
  form: FormGroup<{
    firstName: FormControl<string>;
    lastName: FormControl<string>;
    email: FormControl<string>;
    password: FormControl<string>;
    confirmPassword: FormControl<string>;
    agreeToTerms: FormControl<boolean>;
  }> = this.fb.nonNullable.group(
    {
      firstName: [
        '',
        [
          Validators.required,
          Validators.minLength(2),
          Validators.maxLength(50),
          Validators.pattern(/^[a-zA-Z\s]*$/),
        ],
      ],
      lastName: [
        '',
        [
          Validators.required,
          Validators.minLength(2),
          Validators.maxLength(50),
          Validators.pattern(/^[a-zA-Z\s]*$/),
        ],
      ],
      email: ['', [Validators.required, Validators.email]],
      password: [
        '',
        [
          Validators.required,
          Validators.minLength(8),
          Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]*$/),
        ],
      ],
      confirmPassword: ['', [Validators.required]],
      agreeToTerms: [false, [Validators.requiredTrue]],
    },
    { validators: this.passwordMatchValidator }
  );

  passwordMatchValidator(control: AbstractControl): ValidationErrors | null {
    const password = control.get('password')?.value;
    const confirmPassword = control.get('confirmPassword')?.value;
    if (password && confirmPassword && password !== confirmPassword) {
      return { passwordMismatch: true };
    }
    return null;
  }

  get firstNameControl(): FormControl<string> {
    return this.form.controls.firstName;
  }
  get lastNameControl(): FormControl<string> {
    return this.form.controls.lastName;
  }
  get emailControl(): FormControl<string> {
    return this.form.controls.email;
  }
  get passwordControl(): FormControl<string> {
    return this.form.controls.password;
  }
  get confirmPasswordControl(): FormControl<string> {
    return this.form.controls.confirmPassword;
  }
  get agreeToTermsControl(): FormControl<boolean> {
    return this.form.controls.agreeToTerms;
  }

  goNextStep() {
    this.form.controls.firstName.markAsTouched();
    this.form.controls.lastName.markAsTouched();
    this.form.controls.email.markAsTouched();

    if (
      this.firstNameControl.invalid ||
      this.lastNameControl.invalid ||
      this.emailControl.invalid
    ) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Registration Details Incomplete',
        detail: 'Complete your name and a valid email before continuing.',
      });
      return;
    }

    this.loading.set(true);
    this.serverError.set(null);

    this.auth.checkEmail(this.emailControl.value).subscribe({
      next: res => {
        this.loading.set(false);
        if (res.available) {
          this.step.set(2);
        } else {
          this.serverError.set(
            'This email is already registered. Please login or use a different email.'
          );
          this.messageService.add({
            severity: 'error',
            summary: 'Email Taken',
            detail: this.serverError()!,
          });
        }
      },
      error: () => {
        this.loading.set(false);
        this.serverError.set('Unable to verify email at this moment. Please try again.');
      },
    });
  }

  goPreviousStep(event?: Event) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    this.step.set(1);
    this.serverError.set(null);
  }

  get passwordStrengthLabel(): string {
    const val = this.passwordControl.value || '';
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
    const val = this.passwordControl.value || '';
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
    return (this.passwordControl.value || '').length >= 8;
  }

  get hasUppercase(): boolean {
    return /[A-Z]/.test(this.passwordControl.value || '');
  }

  get hasLowercase(): boolean {
    return /[a-z]/.test(this.passwordControl.value || '');
  }

  get hasNumber(): boolean {
    return /[0-9]/.test(this.passwordControl.value || '');
  }

  get hasSpecialChar(): boolean {
    return /[@$!%*?&]/.test(this.passwordControl.value || '');
  }

  onRegister(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Registration Details Incomplete',
        detail: 'Complete the required registration fields before creating your account.',
      });
      return;
    }

    this.loading.set(true);
    this.serverError.set(null);

    const { confirmPassword: _, ...payload } = this.form.getRawValue();

    this.auth
      .register({
        ...payload,
        rememberMe: true,
      })
      .subscribe({
        next: () => {
          this.loading.set(false);
          this.messageService.add({
            severity: 'success',
            summary: 'Registration Successful',
            detail: 'Your account has been created successfully.',
          });
          void this.router.navigate(['/']);
        },
        error: err => {
          this.loading.set(false);
          const serverMsg = err.error?.message || err.error?.error || err.message;

          if (err?.status === 409) {
            this.serverError.set(
              serverMsg ||
                'This email is already registered. Please login or use a different email.'
            );
          } else {
            this.serverError.set(serverMsg || 'An Error Occurred, please try again');
          }
          this.messageService.add({
            severity: 'error',
            summary: 'Registration Failed',
            detail: this.serverError() || 'Unable to create your account right now.',
          });
        },
      });
  }

  ngOnInit() {
    this.titleService.setTitle(`Register | ${this.brandThemeService.companyName()}`);
    this.metaService.updateTag({ name: 'robots', content: 'noindex, nofollow' });
  }
}
