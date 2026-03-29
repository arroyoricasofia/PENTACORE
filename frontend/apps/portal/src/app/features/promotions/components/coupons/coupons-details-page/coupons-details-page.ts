import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';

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

@Component({
  selector: 'app-coupons-details-page',
  imports: [CommonModule, ButtonModule, TableModule],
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
  coupon: any = null;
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
        this.coupon = res;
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

  goBack(): void {
    this.router.navigate(['/promotions/coupons']);
  }
}
