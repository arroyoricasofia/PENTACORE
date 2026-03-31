import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import {
  CouponFilterValues,
  CouponsFilterModal,
} from '../coupons-filter-modal/coupons-filter-modal';
import { CouponApiService } from '../../../services/coupon-api';
import { Coupon } from '@pentacore/models';
import { Coupon as CouponModel } from '@pentacore/models';

@Component({
  selector: 'app-coupons-page',
  imports: [
    CommonModule,
    TableModule,
    ButtonModule,
    InputTextModule,
    AutoCompleteModule,
    InputGroupModule,
    InputGroupAddonModule,
    CouponsFilterModal,
  ],
  templateUrl: './coupons-page.html',
  styleUrl: './coupons-page.scss',
})
export class CouponsPage implements OnInit {
  private titleService = inject(Title);
  private couponApi = inject(CouponApiService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  coupons: CouponModel[] = [];
  loading = false;
  totalRecords = 0;

  ngOnInit(): void {
    this.titleService.setTitle('Coupons | Pentacore');
    this.loadCoupons();
  }

  loadCoupons(query?: string): void {
    this.loading = true;
    this.couponApi.getAll({ query, page: 1, pageSize: 50 }).subscribe({
      next: (res) => {
        console.log('Raw coupons response:', res);
        this.coupons = res.coupons ?? [];
        this.totalRecords = res.meta?.total || 0;
        this.filteredCoupons = [...this.coupons];
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error loading coupons', err);
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }

  showFilterDialog = false;
  filteredCoupons: Coupon[] = [];
  suggestions: string[] = [];

  onFilterApplied(filter: CouponFilterValues): void {
    // For now, client side filtering of the loaded list
    // Ideally we pass these to the API
    let result = [...this.coupons];

    if (filter.couponType) {
      result = result.filter(c => c.couponType === filter.couponType);
    }
    // ... filtering logic ...
    this.filteredCoupons = result;
  }

  onSearch(event: { query: string }): void {
    this.loadCoupons(event.query);
  }

  onCreateCoupon(): void {
    this.router.navigate(['/promotions/coupons/create'], {
      queryParams: { returnUrl: '/promotions/coupons' },
    });
  }

  onView(coupon: Coupon): void {
    this.router.navigate(['/promotions/coupons', coupon.id]);
  }
}
