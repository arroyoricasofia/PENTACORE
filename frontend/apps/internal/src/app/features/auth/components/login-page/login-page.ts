import {Component, inject, signal, OnInit} from '@angular/core';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { PasswordModule } from 'primeng/password';
import {FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {AuthService} from '../../../../core/services/auth-service';
import {Message} from 'primeng/message';
import { Title } from '@angular/platform-browser';

@Component({
  selector: 'app-login-page',
  imports: [ButtonModule, InputTextModule, PasswordModule, Message, ReactiveFormsModule],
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
  }> = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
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

    const { email, password } = this.form.getRawValue();
    this.auth
      .login({
        email,
        password,
        rememberMe: false,
      })
      .subscribe({
        next: () => {
          this.loading.set(false);
          this.router.navigate(['dashboard']);
        },
        error: () => {
          this.loading.set(false);
          this.serverError.set('An Error Occurred, please try again');
        },
      });
  }
}
