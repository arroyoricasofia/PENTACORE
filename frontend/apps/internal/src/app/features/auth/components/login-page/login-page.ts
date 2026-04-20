import {Component, inject, signal, OnInit} from '@angular/core';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { PasswordModule } from 'primeng/password';
import {FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {AuthService} from '../../../../core/services/auth-service';
import {Message} from 'primeng/message';
import { Title } from '@angular/platform-browser';

import { CheckboxModule } from 'primeng/checkbox';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [
    ButtonModule,
    InputTextModule,
    PasswordModule,
    Message,
    ReactiveFormsModule,
    CheckboxModule,
  ],
  templateUrl: './login-page.html',
  styleUrls: ['./login-page.scss'],
})
export class LoginPage implements OnInit {
  private router = inject(Router);
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private title = inject(Title);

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

  ngOnInit(): void {
    this.title.setTitle('Login │ Pentacore');
  }

  onLogin(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    this.loading.set(true);
    this.serverError.set(null);

    const { email, password, rememberMe } = this.form.getRawValue();
    this.auth
      .login({
        email,
        password,
        rememberMe,
      })
      .subscribe({
        next: () => {
          this.loading.set(false);
          this.router.navigate(['dashboard']);
        },
        error: (err) => {
          this.loading.set(false);
          this.serverError.set(err.error?.message || 'An error occurred, please try again');
        },
      });
  }
}
