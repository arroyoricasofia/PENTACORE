import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';

// --- PrimeNG Imports ---
import { MenubarModule } from 'primeng/menubar';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DividerModule } from 'primeng/divider';
import { DialogModule } from 'primeng/dialog';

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
export class RegisterPage {
  registrationData = {
    lastName: '',
    firstName: '',
    email: '',
    password: '',
    confirmPassword: '',
    agreeToTerms: false,
  };

  submitted = false; // Tracks if button was clicked

  onCreateAccount() {
    this.submitted = true;

    // 1. Check for Empty Fields
    if (
      !this.registrationData.firstName ||
      !this.registrationData.lastName ||
      !this.registrationData.email ||
      !this.registrationData.password ||
      !this.registrationData.confirmPassword
    ) {
      return; // HTML will show "Required" errors
    }

    // 2. Check Password Match
    if (this.registrationData.password !== this.registrationData.confirmPassword) {
      return; // HTML will show "Passwords do not match"
    }

    // 3. Check Terms
    if (!this.registrationData.agreeToTerms) {
      alert('Please agree to the Terms of Service.');
      return;
    }

    console.log('Registration Successful:', this.registrationData);
  }
}
