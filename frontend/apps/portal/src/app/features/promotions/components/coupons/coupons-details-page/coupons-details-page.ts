import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { SkeletonModule } from 'primeng/skeleton';

interface ActiveUser {
  id: string;
  name: string;
  email: string;
  dateRedeemed: string;
  expiryDate: string;
}

interface UsageHistoryEntry {
  id: string;
  orderId: string;
  customerName: string;
  orderTotal: number;
  discountGiven: number;
  dateUsed: string;
}

import { CouponApiService } from '../../../services/coupon-api';
import { Coupon, PercentageCoupon } from '@pentacore/models';

interface ExtendedPercentageCoupon extends Omit<PercentageCoupon, 'percentage'> {
  percentage: number;
}

interface ExtendedCoupon extends Omit<Coupon, 'percentageCoupon'> {
  percentageCoupon?: ExtendedPercentageCoupon | null;
  status?: string;
  totalRedemptions?: number;
  totalRedemptionsTrend?: string;
  totalSavings?: number;
  totalSavingsTrend?: string;
  revenueGenerated?: number;
  revenueGeneratedTrend?: string;
  pointsRequired?: number;
  category?: string;
  product?: string;
  visibility?: string;
}

@Component({
  selector: 'app-coupons-details-page',
  imports: [CommonModule, ButtonModule, TableModule, SkeletonModule],
  templateUrl: './coupons-details-page.html',
  styleUrl: './coupons-details-page.scss',
})
export class CouponsDetailsPage implements OnInit {
  private titleService = inject(Title);
  private couponApi = inject(CouponApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  couponId = '';
  coupon: ExtendedCoupon | null = null;
  loading = false;

  activeUsers: ActiveUser[] = [];
  usageHistory: UsageHistoryEntry[] = [];

  ngOnInit(): void {
    this.titleService.setTitle('Coupon Details | Pentacore');
    this.couponId = this.route.snapshot.paramMap.get('coupon-id') ?? '';
    console.log('Coupon Details Page initialized with ID:', this.couponId);
    if (this.couponId) {
      this.loadCoupon(this.couponId);
    }
  }

  loadCoupon(id: string): void {
    console.log('Fetching coupon details for:', id);
    this.loading = true;
    this.cdr.detectChanges();

    this.couponApi.get(id).subscribe({
      next: (res) => {
        console.log('Successfully loaded coupon:', res);
        const data = res as unknown as ExtendedCoupon;
        this.coupon = {
          ...res,
          status: data.status || 'Active',
          totalRedemptions: data.totalRedemptions || 0,
          totalRedemptionsTrend: data.totalRedemptionsTrend || '0% vs prev',
          totalSavings: data.totalSavings || 0,
          totalSavingsTrend: data.totalSavingsTrend || '0% vs prev',
          revenueGenerated: data.revenueGenerated || 0,
          revenueGeneratedTrend: data.revenueGeneratedTrend || '0% vs prev',
          pointsRequired: data.pointsRequired || 0,
          category: data.category || 'All',
          product: data.product || 'All',
          visibility: data.visibility || 'Visible',
          percentageCoupon: res.percentageCoupon
            ? {
                ...res.percentageCoupon,
                percentage: parseFloat(res.percentageCoupon.percentage),
              }
            : null,
        } as ExtendedCoupon;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Failed to load coupon details:', err);
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }

  goToEdit(): void {
    this.router.navigate(['/promotions/coupons', this.couponId, 'edit']);
  }

  goBack(): void {
    this.router.navigate(['/promotions/coupons']);
  }
}
