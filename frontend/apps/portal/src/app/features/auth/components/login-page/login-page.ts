import { Title } from '@angular/platform-browser';
import { Component, inject, signal, OnInit } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { PasswordModule } from 'primeng/password';
import { MessageModule } from 'primeng/message';
import {Checkbox} from 'primeng/checkbox';
import {AuthService} from '../../../../core/services/auth-service';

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

  ngOnInit(): void {
    this.titleService.setTitle('Login | Pentacore');
  }

  private router = inject(Router);
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);

  loading = signal(false);
  serverError = signal<string | null>(null);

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
    console.log(this.form.getRawValue())

    this.loading.set(true);
    this.serverError.set(null);

    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => {
        this.loading.set(false);
        this.router.navigate(['dashboard']);
      },
      error: (err) => {
        this.loading.set(false);
        const errorMessage = err.error?.message || 'Invalid email or password. Please try again.';
        this.serverError.set(errorMessage);
      },
    });
  }
}
