import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject, ChangeDetectorRef, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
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
import {BrandThemeService} from '../../../../../core/services/brand-theme.service';

interface ExtendedPercentageCoupon extends Omit<PercentageCoupon, 'percentage'> {
  percentage: number;
}

interface ExtendedCoupon extends Omit<Coupon, 'percentageCoupon'> {
  percentageCoupon?: ExtendedPercentageCoupon | null;
  totalRedemptions?: number;
  totalRedemptionsTrend?: string;
  totalSavings?: number;
  totalSavingsTrend?: string;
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
  protected readonly brandThemeService = inject(BrandThemeService);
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
  activeUsersTotal = 0;
  activeUsersLoading = false;

  usageHistory: UsageHistoryEntry[] = [];
  usageHistoryTotal = 0;
  usageHistoryLoading = false;

  // --- Give Coupon Modal ---
  showGiveModal = false;
  giveQuantity = 1;
  selectedCustomer: CustomerSuggestion | null = null;
  customerSuggestions: CustomerSuggestion[] = [];
  giving = signal(false);
  private searchSubject = new Subject<string>();

  ngOnInit(): void {
    this.titleService.setTitle(`Coupon Details | ${this.brandThemeService.companyName()}`);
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

        const categoryNames = res.categories?.map(c => c.name).filter(Boolean) || [];
        const productNames = res.products?.map(p => p.name).filter(Boolean) || [];

        this.coupon = {
          ...res,
          status: data.status || 'Active',
          totalRedemptions: data.totalRedemptions || 0,
          totalRedemptionsTrend: data.totalRedemptionsTrend || '0% vs prev',
          totalSavings: data.totalSavings || 0,
          totalSavingsTrend: data.totalSavingsTrend || '0% vs prev',
          pointsRequired: data.pointsRequired || 0,
          category: categoryNames.length > 0 ? categoryNames.join(', ') : 'All',
          product: productNames.length > 0 ? productNames.join(', ') : 'All',
          visibility: data.visibility || 'Visible',
          percentageCoupon: res.percentageCoupon
            ? {
                ...res.percentageCoupon,
                percentage: (() => {
                  const rawPct = parseFloat(res.percentageCoupon.percentage || '0');
                  return rawPct <= 1 ? rawPct * 100 : rawPct;
                })() / 100,
              }
            : null,
        } as ExtendedCoupon;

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

  loadActiveUsers(event: TableLazyLoadEvent): void {
    if (!this.couponId) return;

    this.activeUsersLoading = true;
    const page = event.first && event.rows ? Math.floor(event.first / event.rows) + 1 : 1;
    const pageSize = event.rows || 5;

    this.couponApi.getActiveUsers(this.couponId, { page, pageSize }).subscribe({
      next: res => {
        this.activeUsers = (res.data as unknown as ActiveUser[]) || [];
        this.activeUsersTotal = res.meta?.total || this.activeUsers.length;
        this.activeUsersLoading = false;
        this.cdr.markForCheck();
      },
      error: err => {
        console.error('Error loading active users', err);
        this.activeUsersLoading = false;
        this.cdr.markForCheck();
      },
    });
  }

  loadUsageHistory(event: TableLazyLoadEvent): void {
    if (!this.couponId) return;

    this.usageHistoryLoading = true;
    const page = event.first && event.rows ? Math.floor(event.first / event.rows) + 1 : 1;
    const pageSize = event.rows || 5;

    this.couponApi.getUsageHistory(this.couponId, { page, pageSize }).subscribe({
      next: res => {
        this.usageHistory = (res.data as unknown as UsageHistoryEntry[]) || [];
        this.usageHistoryTotal = res.meta?.total || this.usageHistory.length;
        this.usageHistoryLoading = false;
        this.cdr.markForCheck();
      },
      error: err => {
        console.error('Error loading usage history', err);
        this.usageHistoryLoading = false;
        this.cdr.markForCheck();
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

  onSearchCustomer(event: { query: string }): void {
    this.onCustomerSearch(event);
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
