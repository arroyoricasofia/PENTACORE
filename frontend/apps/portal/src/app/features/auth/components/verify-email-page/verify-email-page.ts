import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthApiService } from '../../services/auth-api';
import { AuthService } from '../../../../core/services/auth-service';
import { ButtonModule } from 'primeng/button';
import { Title } from '@angular/platform-browser';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-verify-email-page',
  standalone: true,
  imports: [ButtonModule],
  templateUrl: './verify-email-page.html',
  styleUrls: ['./verify-email-page.scss'],
})
export class VerifyEmailPage implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private authApi = inject(AuthApiService);
  private authService = inject(AuthService);
  private title = inject(Title);
  protected brandThemeService = inject(BrandThemeService);

  token: string | null = null;
  state = signal<'idle' | 'verifying' | 'success' | 'expired' | 'invalid'>('idle');

  ngOnInit(): void {
    this.title.setTitle(`Verify Email │ ${this.brandThemeService.companyName()}`);

    this.token = this.route.snapshot.queryParamMap.get('token');

    if (!this.token) {
      this.state.set('invalid');
      return;
    }

    // Auto-verify on landing from email link
    this.verifyEmail();
  }

  verifyEmail(): void {
    if (!this.token) return;

    this.state.set('verifying');
    this.authApi.verifyEmail(this.token).subscribe({
      next: () => {
        this.state.set('success');
        this.authService.checkAuth().subscribe();
      },
      error: err => {
        this.state.set(err.status === 410 ? 'expired' : 'invalid');
      },
    });
  }

  goToLogin(): void {
    this.router.navigate(['/auth/login']);
  }
}
