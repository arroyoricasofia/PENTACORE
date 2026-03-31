import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit } from '@angular/core';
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

interface Coupon {
  code: string;
  type: string;
  value: string;
  activeUsers: number | null;
  expiry: string;
  associatedEvent: string;
  status: 'Active' | 'Disabled';
}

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

  ngOnInit(): void {
    this.titleService.setTitle('Coupons | Pentacore');
  }

  private router = inject(Router);

  coupons: Coupon[] = [
    {
      code: 'MARINE10',
      type: 'Percentage Discount',
      value: '10%',
      activeUsers: 15,
      expiry: '2025-12-25',
      associatedEvent: '',
      status: 'Active',
    },
    {
      code: 'MARINE20',
      type: 'Fixed Amount Discount',
      value: '10%',
      activeUsers: null,
      expiry: '2025-12-25',
      associatedEvent: '',
      status: 'Disabled',
    },
  ];

  showFilterDialog = false;
  filteredCoupons: Coupon[] = [...this.coupons];
  suggestions: string[] = [];

  onFilterApplied(filter: CouponFilterValues): void {
    let result = [...this.coupons];

    if (filter.couponType) {
      result = result.filter(c => c.type === filter.couponType);
    }
    if (filter.expiryStart) {
      result = result.filter(c => new Date(c.expiry) >= filter.expiryStart!);
    }
    if (filter.expiryEnd) {
      result = result.filter(c => new Date(c.expiry) <= filter.expiryEnd!);
    }
    if (filter.sortBy === 'code_asc') result.sort((a, b) => a.code.localeCompare(b.code));
    if (filter.sortBy === 'code_desc') result.sort((a, b) => b.code.localeCompare(a.code));
    if (filter.sortBy === 'expiry_asc') result.sort((a, b) => a.expiry.localeCompare(b.expiry));
    if (filter.sortBy === 'expiry_desc') result.sort((a, b) => b.expiry.localeCompare(a.expiry));

    this.filteredCoupons = result;
  }

  onSearch(event: { query: string }): void {
    this.suggestions = this.coupons
      .map(c => c.code)
      .filter(code => code.toLowerCase().includes(event.query.toLowerCase()));
  }

  onCreateCoupon(): void {
    this.router.navigate(['/promotions/coupons/create'], {
      queryParams: { returnUrl: '/promotions/coupons' },
    });
  }

  onView(coupon: Coupon): void {
    this.router.navigate(['/promotions/coupons', coupon.code]);
  }
}
