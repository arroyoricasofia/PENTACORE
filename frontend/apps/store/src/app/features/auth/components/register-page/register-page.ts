import {Component, inject, OnInit, signal} from '@angular/core';
import { CommonModule } from '@angular/common';
import {FormBuilder, FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators} from '@angular/forms';
import {Router, RouterModule} from '@angular/router';
import { MenubarModule } from 'primeng/menubar';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DividerModule } from 'primeng/divider';
import { DialogModule } from 'primeng/dialog';
import {AuthService} from '../../../../core/services/auth-service';
import { MessageService } from 'primeng/api';
import {Message} from 'primeng/message';
import {Password} from 'primeng/password';
import {Title} from '@angular/platform-browser';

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

  loading = signal(false);
  serverError = signal<string | null>(null);
  form: FormGroup<{
    firstName: FormControl<string>;
    lastName: FormControl<string>;
    email: FormControl<string>;
    password: FormControl<string>;
    agreeToTerms: FormControl<boolean>;
  }> = this.fb.nonNullable.group({
    firstName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50), Validators.pattern(/^[a-zA-Z\s]*$/)]],
    lastName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50), Validators.pattern(/^[a-zA-Z\s]*$/)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8), Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]*$/)]],
    agreeToTerms: [false, [Validators.requiredTrue]],
  });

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
  get agreeToTermsControl(): FormControl<boolean> {
    return this.form.controls.agreeToTerms;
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

    const { ...payload } = this.form.getRawValue()

    this.auth.register({
      ...payload,
      rememberMe: true
    }).subscribe({
      next: () => {
        this.loading.set(false);
        this.messageService.add({
          severity: 'success',
          summary: 'Registration Successful',
          detail: 'Your account has been created successfully.',
        });
        void this.router.navigate(['/']);
      },
      error: (err) => {
        this.loading.set(false);
        const serverMsg = err.error?.message || err.error?.error || err.message;
        
        if (err?.status === 409) {
          this.serverError.set(serverMsg || 'This email is already registered. Please login or use a different email.');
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
    this.titleService.setTitle('Register');
  }
}
