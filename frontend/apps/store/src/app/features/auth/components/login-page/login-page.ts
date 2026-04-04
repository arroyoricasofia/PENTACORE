import {Component, inject, OnInit, signal} from '@angular/core';
import { CommonModule } from '@angular/common';
import {FormBuilder, FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators} from '@angular/forms';
import {Router, RouterModule} from '@angular/router';

// --- PrimeNG Imports ---
import { MenubarModule } from 'primeng/menubar';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';
import {AuthService} from '../../../../core/services/auth-service';
import {Message} from 'primeng/message';
import {Password} from 'primeng/password';
import {Title} from '@angular/platform-browser';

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
export class LoginPage implements OnInit{
  private titleService = inject(Title);
  private router = inject(Router);
  private fb = inject(FormBuilder);
  protected auth = inject(AuthService);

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

    this.loading.set(true);
    this.serverError.set(null);

    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => {
        this.loading.set(false);
        this.router.navigate(['account']);
      },

      error: (err) => {
        this.loading.set(false);
        const serverMessage = err.error?.error || err.error?.message;
        const debugInfo = err.error?.debug;
        this.serverError.set(
          debugInfo ? `${serverMessage} (${debugInfo})` : serverMessage || 'An error occurred. Please try again.'
        );
      },
    });
  }

  ngOnInit() {
    this.titleService.setTitle('Login');
  }
}
