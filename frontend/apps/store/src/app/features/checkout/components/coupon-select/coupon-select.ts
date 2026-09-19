import { Component, inject, input, model, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { TooltipModule } from 'primeng/tooltip';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MessageService } from 'primeng/api';
import { CheckoutStore } from '../../store/checkout.store';
import { CustomerCouponWithDetails } from '@pentacore/models';

export interface CouponValidationDetails {
  isApplicable: boolean;
  amountNeeded: number;
  message: string;
  discountAmount?: number;
}

@Component({
  selector: 'app-coupon-select',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    ProgressSpinnerModule,
    TooltipModule,
    ButtonModule,
    InputTextModule,
  ],
  templateUrl: './coupon-select.html',
  styleUrl: './coupon-select.scss',
})
export class CouponSelect {
  readonly checkoutStore = inject(CheckoutStore);
  private readonly messageService = inject(MessageService);

  visible = model<boolean>(false);
  bestCouponId = input<number | null>(null);
  couponValidationInfo = input.required<Record<number, CouponValidationDetails>>();

  couponSelected = output<number>();
  couponRemoved = output<void>();

  promoCodeInput = signal('');
  claimingCouponId = signal<string | null>(null);

  onApplyPromoCode() {
    const code = this.promoCodeInput().trim();
    if (!code) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Enter Promo Code',
        detail: 'Please type a promo code before applying.',
      });
      return;
    }

    this.checkoutStore.claimByCodeAndApply({
      code,
      onSuccess: coupon => {
        this.promoCodeInput.set('');
        this.couponSelected.emit(coupon.customerCouponId);
        this.visible.set(false);
      },
    });
  }

  onClaimAndApply(coupon: CustomerCouponWithDetails) {
    if (this.claimingCouponId()) return;

    this.claimingCouponId.set(coupon.id);
    this.checkoutStore.claimAndApplyCoupon({
      couponId: coupon.id,
      onSuccess: claimed => {
        this.claimingCouponId.set(null);
        this.couponSelected.emit(claimed.customerCouponId);
        this.visible.set(false);
      },
    });
  }

  onSelectCoupon(id: number) {
    const info = this.couponValidationInfo()[id];
    if (info?.isApplicable) {
      this.checkoutStore.setSelectedCouponId(id);
      this.couponSelected.emit(id);
      this.visible.set(false);
      this.messageService.add({
        severity: 'success',
        summary: 'Coupon Applied',
        detail: 'The selected coupon was applied to this checkout.',
      });
      return;
    }

    this.messageService.add({
      severity: 'warn',
      summary: 'Coupon Unavailable',
      detail: info?.message || 'This coupon cannot be applied to the current checkout items.',
    });
  }

  onRemoveCoupon() {
    this.checkoutStore.setSelectedCouponId(null);
    this.couponRemoved.emit();
    this.messageService.add({
      severity: 'info',
      summary: 'Coupon Removed',
      detail: 'The coupon was removed from this checkout.',
    });
  }

  isCouponApplicable(id: number): boolean {
    return this.couponValidationInfo()[id]?.isApplicable ?? false;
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
