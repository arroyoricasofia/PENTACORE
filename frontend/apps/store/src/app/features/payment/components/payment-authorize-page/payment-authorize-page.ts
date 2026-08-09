import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { CustomerPaymentMethodDto } from '@pentacore/models';
import { PaymentMethodsApiService } from '../../services/payment-methods-api.service';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-payment-authorize',
  standalone: true,
  imports: [CommonModule, FormsModule, ButtonModule, ProgressSpinnerModule, RouterModule],
  templateUrl: './payment-authorize-page.html',
  styleUrls: ['./payment-authorize-page.scss'],
})
export class PaymentAuthorizePage implements OnInit {
  private titleService = inject(Title);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private messageService = inject(MessageService);
  private paymentMethodsApi = inject(PaymentMethodsApiService);
  protected brandThemeService = inject(BrandThemeService);

  methodId = signal<number | null>(null);
  authCode = signal('');
  isSubmitting = signal(false);
  isSuccess = signal(false);
  method = signal<CustomerPaymentMethodDto | null>(null);

  isCodeInvalid = computed(() => this.authCode().trim().length === 0);

  ngOnInit(): void {
    this.titleService.setTitle(`Authorize Payment Method | ${this.brandThemeService.companyName()}`);
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isFinite(id) || id <= 0) {
      this.messageService.add({
        severity: 'error',
        summary: 'Invalid Link',
        detail: 'This authorization link is invalid.',
      });
      this.router.navigate(['/account/payment']);
      return;
    }
    this.methodId.set(id);
  }

  updateAuthCode(value: string): void {
    this.authCode.set(value);
  }

  submit(): void {
    const id = this.methodId();
    const code = this.authCode().trim();
    if (!id || !code || this.isSubmitting()) return;

    this.isSubmitting.set(true);
    this.paymentMethodsApi.auth(id, { authCode: code }).subscribe({
      next: res => {
        this.isSubmitting.set(false);
        this.method.set(res.data);
        if (res.data.status === 'ACTIVE') {
          this.isSuccess.set(true);
          this.messageService.add({
            severity: 'success',
            summary: 'Authorization Successful',
            detail: `${res.data.displayName} is now active and ready to use.`,
          });
        } else {
          this.messageService.add({
            severity: 'warn',
            summary: 'Pending',
            detail: `Status: ${res.data.status}. Please wait or contact support.`,
          });
        }
      },
      error: err => {
        this.isSubmitting.set(false);
        const msg = err?.error?.message || 'Authorization failed. Check your OTP and try again.';
        this.messageService.add({
          severity: 'error',
          summary: 'Authorization Failed',
          detail: msg,
        });
      },
    });
  }

  goToPaymentMethods(): void {
    this.router.navigate(['/account/payment']);
  }
}
