import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import {Router, RouterModule} from '@angular/router';
import { RegisterRequest } from '@pentacore/validators';
import { MenubarModule } from 'primeng/menubar';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DividerModule } from 'primeng/divider';
import { DialogModule } from 'primeng/dialog';
import { AuthApiService } from '../../services/auth-api';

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
  ],
  templateUrl: './register-page.html',
  styleUrl: './register-page.scss',
})
export class RegisterPage implements OnInit {
  private titleService = inject(Title);
  private router = inject(Router);
  private auth = inject(AuthApiService);

  registrationData = {
    lastName: '',
    firstName: '',
    email: '',
    password: '',
    confirmPassword: '',
    rememberMe: false,
    agreeToTerms: false,
  };

  submitted = false; // Tracks if button was clicked
  loading = false;
  errorMessage = '';

  onCreateAccount() {
    this.submitted = true;
    this.errorMessage = '';

    if (
      !this.registrationData.firstName ||
      !this.registrationData.lastName ||
      !this.registrationData.email ||
      !this.registrationData.password ||
      !this.registrationData.confirmPassword
    ) {
      return;
    }

    if (this.registrationData.password !== this.registrationData.confirmPassword) {
      return; // HTML will show "Passwords do not match"
    }

    // 3. Check Terms
    if (!this.registrationData.agreeToTerms) {
      alert('Please agree to the Terms of Service.');
      return;
    }

    const payload: RegisterRequest = {
      firstName: this.registrationData.firstName,
      lastName: this.registrationData.lastName,
      email: this.registrationData.email,
      password: this.registrationData.password,
      rememberMe: this.registrationData.rememberMe,
    };

    this.loading = true;
    this.auth.register(payload).subscribe({
      next: () => {
        this.loading = false;
        this.router.navigate(['dashboard']);
      },
      error: (error: { message?: string }) => {
        this.loading = false;
        this.errorMessage = error?.message ?? 'Registration failed. Please try again.';
      },
    });
  }

  ngOnInit() {
    this.titleService.setTitle('Register');
  }
}
