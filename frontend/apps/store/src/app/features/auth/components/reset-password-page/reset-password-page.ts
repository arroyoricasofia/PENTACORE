import { Component, inject, OnInit } from '@angular/core';
import {AuthApiService} from '../../services/auth-api';
import {ActivatedRoute, Router} from '@angular/router';

@Component({
  selector: 'app-reset-password-page',
  imports: [],
  templateUrl: './reset-password-page.html',
  styleUrl: './reset-password-page.scss',
})
export class ResetPasswordPage implements OnInit  {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private authApi = inject(AuthApiService);

  token = '';
  tokenState: 'validating' | 'valid' | 'invalid' | 'expired' = 'validating';
  isSubmitting = false;
  submitted = false;

  ngOnInit() {
    this.token = this.route.snapshot.queryParamMap.get('token')!;
    this.authApi.validateResetToken(this.token).subscribe({
      next: () => this.tokenState = 'valid',
      error: (err) => {
        this.tokenState = err.status === 410 ? 'expired' : 'invalid';
      }
    });
  }

  onSubmit(password: string) {
    this.submitted = true;
    if (!password) return;

    this.isSubmitting = true;
    this.authApi.resetPassword(this.token, password).subscribe({
      next: () => this.router.navigate(['/login'], { queryParams: { toast: 'password-reset' } }),
      error: () => {
        this.isSubmitting = false;
        this.tokenState = 'invalid';
      }
    });
  }
}
