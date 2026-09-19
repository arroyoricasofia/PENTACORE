import { Component, inject, OnInit, ChangeDetectorRef, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { MessageService } from 'primeng/api';
import { CouponsApiService } from '../../services/coupons-api';
import { Clipboard } from '@angular/cdk/clipboard';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SkeletonModule } from 'primeng/skeleton';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { CustomerCouponWithDetails } from '@pentacore/models';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import { forkJoin } from 'rxjs';

@Component({
  selector: 'app-coupons-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    InputTextModule,
    SkeletonModule,
    TagModule,
    TooltipModule,
  ],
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

  activeCoupons = signal<CustomerCouponWithDetails[]>([]);
  availableCoupons = signal<CustomerCouponWithDetails[]>([]);
  activeTab = signal<'available' | 'vouchers'>('available');

  isLoading = signal(false);
  error = signal<string | null>(null);
  claimingCouponId = signal<string | null>(null);
  promoCodeInput = signal('');
  isRedeemingCode = signal(false);

  ngOnInit() {
    this.titleService.setTitle(`Coupons | ${this.brandThemeService.companyName()}`);
    this.loadCoupons();
  }

  loadCoupons() {
    this.isLoading.set(true);
    this.error.set(null);

    forkJoin({
      active: this.couponsApi.getActiveCoupons(),
      available: this.couponsApi.getAvailableCoupons(),
    }).subscribe({
      next: ({ active, available }) => {
        const activeList = active || [];
        const availableList = available || [];
        this.activeCoupons.set(activeList);
        this.availableCoupons.set(availableList);
        this.isLoading.set(false);

        // If no available coupons to claim but user has active vouchers, default to vouchers tab
        if (availableList.length === 0 && activeList.length > 0) {
          this.activeTab.set('vouchers');
        }
        this.cdr.detectChanges();
      },
      error: err => {
        this.error.set('Failed to load coupons.');
        this.isLoading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Coupons Unavailable',
          detail: err.error?.message || 'Unable to load coupons right now.',
        });
        this.cdr.detectChanges();
      },
    });
  }

  onClaim(coupon: CustomerCouponWithDetails) {
    if (this.claimingCouponId()) return;

    this.claimingCouponId.set(coupon.id);
    this.couponsApi.claimCoupon(coupon.id).subscribe({
      next: claimed => {
        this.claimingCouponId.set(null);
        // Remove from available list
        this.availableCoupons.update(list => list.filter(c => c.id !== coupon.id));
        // Add to active vouchers list
        const toAdd = claimed && claimed.code ? claimed : { ...coupon, customerCouponId: claimed?.customerCouponId || coupon.customerCouponId };
        this.activeCoupons.update(list => [toAdd, ...list]);

        this.messageService.add({
          severity: 'success',
          summary: 'Coupon Claimed!',
          detail: `Coupon "${coupon.code}" was claimed and added to your coupons.`,
        });
        this.cdr.detectChanges();
      },
      error: err => {
        this.claimingCouponId.set(null);
        this.messageService.add({
          severity: 'error',
          summary: 'Claim Failed',
          detail: err.error?.message || 'Could not claim this coupon. Please try again.',
        });
        this.cdr.detectChanges();
      },
    });
  }

  onRedeemCode() {
    const code = this.promoCodeInput().trim();
    if (!code) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Enter Promo Code',
        detail: 'Please enter a valid coupon code to redeem.',
      });
      return;
    }

    this.isRedeemingCode.set(true);
    this.couponsApi.claimCouponByCode(code).subscribe({
      next: claimed => {
        this.isRedeemingCode.set(false);
        this.promoCodeInput.set('');

        // Remove from available if present
        this.availableCoupons.update(list =>
          list.filter(c => c.code.toLowerCase() !== code.toLowerCase())
        );

        // Add to active vouchers
        this.activeCoupons.update(list => [
          claimed,
          ...list.filter(c => c.customerCouponId !== claimed.customerCouponId),
        ]);

        // Switch to vouchers tab to show the claimed coupon
        this.activeTab.set('vouchers');

        this.messageService.add({
          severity: 'success',
          summary: 'Promo Code Redeemed!',
          detail: `Coupon "${claimed.code}" was successfully added to your vouchers.`,
        });
        this.cdr.detectChanges();
      },
      error: err => {
        this.isRedeemingCode.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Redemption Failed',
          detail: err.error?.message || 'Invalid or expired coupon code.',
        });
        this.cdr.detectChanges();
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
