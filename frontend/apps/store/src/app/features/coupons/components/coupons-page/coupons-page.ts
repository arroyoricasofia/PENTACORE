import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Title } from '@angular/platform-browser';
import { MessageService } from 'primeng/api';
import { CouponsApiService } from '../../services/coupons-api';
import { Clipboard } from '@angular/cdk/clipboard';
import { ButtonModule } from 'primeng/button';
import { SkeletonModule } from 'primeng/skeleton';
import { CustomerCouponWithDetails } from '@pentacore/models';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-coupons-page',
  standalone: true,
  imports: [CommonModule, ButtonModule, SkeletonModule],
  templateUrl: './coupons-page.html',
  styleUrl: './coupons-page.scss',
})
export class CouponsPage implements OnInit {
  private titleService = inject(Title);
  private couponsApi = inject(CouponsApiService);
  private clipboard = inject(Clipboard);
  private messageService = inject(MessageService);
  private cdr = inject(ChangeDetectorRef);
  protected brandThemeService = inject(BrandThemeService);

  activeCoupons: CustomerCouponWithDetails[] = [];
  availableCoupons: CustomerCouponWithDetails[] = [];

  isLoading = false;
  error: string | null = null;

  ngOnInit() {
    this.titleService.setTitle(`Coupons | ${this.brandThemeService.companyName()}`);
    this.loadCoupons();
  }

  loadCoupons() {
    this.isLoading = true;
    this.error = null;

    this.couponsApi.getActiveCoupons().subscribe({
      next: coupons => {
        this.activeCoupons = coupons;
        this.checkLoadingComplete();
        this.cdr.detectChanges();
      },
      error: err => {
        this.error = 'Failed to load active coupons.';
        this.isLoading = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Coupons Unavailable',
          detail: err.error?.message || 'Unable to load your active coupons right now.',
        });
        this.cdr.detectChanges();
      },
    });

    this.couponsApi.getAvailableCoupons().subscribe({
      next: coupons => {
        this.availableCoupons = coupons;
        this.checkLoadingComplete();
        this.cdr.detectChanges();
      },
      error: err => {
        this.error = 'Failed to load available coupons.';
        this.isLoading = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Coupons Unavailable',
          detail: err.error?.message || 'Unable to load the available coupons right now.',
        });
        this.cdr.detectChanges();
      },
    });
  }

  private checkLoadingComplete() {
    if (this.activeCoupons !== undefined && this.availableCoupons !== undefined) {
      this.isLoading = false;
    }
  }

  onClaim(couponId: string) {
    this.couponsApi.claimCoupon(couponId).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Coupon Claimed',
          detail: 'Coupon claimed successfully!',
        });
        this.loadCoupons();
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Claim Failed',
          detail: 'Failed to claim coupon. It might already be claimed or expired.',
        });
      },
    });
  }

  onUse(code: string) {
    const pending = this.clipboard.beginCopy(code);
    let remainingAttempts = 3;
    const attempt = () => {
      const result = pending.copy();
      if (!result && --remainingAttempts) {
        setTimeout(attempt);
      } else {
        pending.destroy();
        if (result) {
          this.messageService.add({
            severity: 'info',
            summary: 'Copied',
            detail: `Coupon code ${code} copied to clipboard!`,
          });
        } else {
          this.messageService.add({
            severity: 'error',
            summary: 'Copy Failed',
            detail: 'We could not copy the coupon code. Please try again.',
          });
        }
      }
    };
    attempt();
  }

  onAction(msg: string) {
    this.messageService.add({
      severity: 'info',
      summary: 'Action',
      detail: msg,
    });
  }

  getApplicabilityText(coupon: CustomerCouponWithDetails): string {
    if (coupon.products && coupon.products.length > 0) {
      const names = coupon.products
        .slice(0, 2)
        .map(p => p.name)
        .join(', ');
      const more = coupon.products.length > 2 ? ` & ${coupon.products.length - 2} more` : '';
      return `Applicable to: ${names}${more}`;
    }
    if (coupon.categories && coupon.categories.length > 0) {
      const names = coupon.categories
        .slice(0, 2)
        .map(c => c.name)
        .join(', ');
      const more = coupon.categories.length > 2 ? ` & ${coupon.categories.length - 2} more` : '';
      return `Applicable to: ${names}${more}`;
    }
    return 'Applicable to all products';
  }
}
