import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { RouterModule } from '@angular/router';

// --- PrimeNG Imports ---
import { MenubarModule } from 'primeng/menubar';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';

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
  ],
  templateUrl: './login-page.html',
  styleUrl: './login-page.scss',
})
export class LoginPage implements OnInit {
  private titleService = inject(Title);
  loginData = { email: '', password: '', rememberMe: false };
  displayContact = false;

  // Validation Variables
  errorMessage = ''; // For "User not found" or "Wrong password"
  submitted = false;

  onLogin() {
    this.submitted = true;
    this.errorMessage = ''; // Reset error

    // 1. Basic Validation (Empty fields)
    if (!this.loginData.email || !this.loginData.password) {
      return; // The HTML will show the "required" errors automatically
    }

    // 2. Simulate Backend Validation
    // In a real app, this is where you call your AuthService
    if (this.loginData.email !== 'admin@pentacore.com') {
      this.errorMessage = 'User not found. Please register.';
      return;
    }

    if (this.loginData.password !== '12345') {
      this.errorMessage = 'Wrong password. Please try again.';
      return;
    }

    // 3. Success
    console.log('Login Successful!', this.loginData);
  }

  showContactDialog() {
    this.displayContact = true;
  }

  ngOnInit() {
    this.titleService.setTitle('Login');
  }
}
