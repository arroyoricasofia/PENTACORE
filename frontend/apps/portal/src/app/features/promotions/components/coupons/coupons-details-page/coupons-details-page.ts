import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject, ChangeDetectorRef, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { SkeletonModule } from 'primeng/skeleton';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { debounceTime, distinctUntilChanged, Subject, switchMap } from 'rxjs';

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

interface CustomerSuggestion {
  id: string;
  label: string;
  email: string;
}

import { CouponApiService } from '../../../services/coupon-api';
import { Coupon, PercentageCoupon, PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../../core/services/auth-service';
import { CustomersApiService } from '../../../../customers/services/customers-api';

interface ExtendedPercentageCoupon extends Omit<PercentageCoupon, 'percentage'> {
  percentage: number;
}

interface ExtendedCoupon extends Omit<Coupon, 'percentageCoupon'> {
  percentageCoupon?: ExtendedPercentageCoupon | null;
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
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    TableModule,
    SkeletonModule,
    DialogModule,
    InputNumberModule,
    AutoCompleteModule,
    TagModule,
    TooltipModule,
    ToastModule,
  ],
  providers: [MessageService],
  templateUrl: './coupons-details-page.html',
  styleUrl: './coupons-details-page.scss',
})
export class CouponsDetailsPage implements OnInit {
  private titleService = inject(Title);
  private couponApi = inject(CouponApiService);
  private customersApi = inject(CustomersApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  private messageService = inject(MessageService);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;

  couponId = '';
  coupon: ExtendedCoupon | null = null;
  loading = false;

  activeUsers: ActiveUser[] = [];
  usageHistory: UsageHistoryEntry[] = [];

  // --- Give Coupon Modal ---
  showGiveModal = false;
  giveQuantity = 1;
  selectedCustomer: CustomerSuggestion | null = null;
  customerSuggestions: CustomerSuggestion[] = [];
  giving = signal(false);
  private searchSubject = new Subject<string>();

  ngOnInit(): void {
    this.titleService.setTitle('Coupon Details | Pentacore');
    this.couponId = this.route.snapshot.paramMap.get('coupon-id') ?? '';
    if (this.couponId) {
      this.loadCoupon(this.couponId);
    }

    // Set up debounced customer search
    this.searchSubject
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        switchMap(query => this.customersApi.getAll({ query, page: 1 }))
      )
      .subscribe({
        next: res => {
          this.customerSuggestions = res.customers.map(c => ({
            id: c.id,
            label: `${c.firstName ?? ''} ${c.lastName ?? ''}`.trim() || c.email,
            email: c.email,
          }));
          this.cdr.markForCheck();
        },
        error: () => {
          this.customerSuggestions = [];
        },
      });
  }

  loadCoupon(id: string): void {
    this.loading = true;
    this.cdr.detectChanges();

    this.couponApi.get(id).subscribe({
      next: res => {
        const data = res as unknown as ExtendedCoupon & {
          activeUsers?: ActiveUser[];
          usageHistory?: UsageHistoryEntry[];
        };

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

        this.activeUsers = data.activeUsers || [];
        this.usageHistory = data.usageHistory || [];

        this.loading = false;
        this.cdr.detectChanges();
      },
      error: err => {
        console.error('Failed to load coupon details:', err);
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }

  openGiveModal(): void {
    this.selectedCustomer = null;
    this.giveQuantity = 1;
    this.customerSuggestions = [];
    this.showGiveModal = true;
  }

  onCustomerSearch(event: { query: string }): void {
    if (event.query.trim().length >= 2) {
      this.searchSubject.next(event.query.trim());
    } else {
      this.customerSuggestions = [];
    }
  }

  giveCoupon(): void {
    if (!this.selectedCustomer || !this.giveQuantity || this.giveQuantity < 1) return;

    this.giving.set(true);
    this.couponApi
      .giveCoupon(this.couponId, {
        userId: this.selectedCustomer.id,
        quantity: this.giveQuantity,
      })
      .subscribe({
        next: res => {
          this.giving.set(false);
          this.showGiveModal = false;
          this.messageService.add({
            severity: 'success',
            summary: 'Coupon Given',
            detail: `${res.given} copy/copies of "${res.couponCode}" successfully given to the customer.`,
          });
          this.cdr.markForCheck();
        },
        error: err => {
          this.giving.set(false);
          this.messageService.add({
            severity: 'error',
            summary: 'Failed to Give Coupon',
            detail: err.error?.message || err.message || 'An unexpected error occurred.',
          });
          this.cdr.markForCheck();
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
