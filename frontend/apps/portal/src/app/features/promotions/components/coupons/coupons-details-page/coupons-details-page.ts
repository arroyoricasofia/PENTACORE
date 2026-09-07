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
import { InputTextModule } from 'primeng/inputtext';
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
  initials: string;
  avatarBg: string;
  ordersCount?: number;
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
    InputTextModule,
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
  quantityPresets = [1, 2, 3, 5, 10];
  selectedCustomer: CustomerSuggestion | null = null;
  customerSuggestions: CustomerSuggestion[] = [];
  customerSearchQuery = '';
  customersLoading = false;
  customerCurrentPage = 1;
  customerTotalPages = 1;
  customerTotalRecords = 0;
  giving = signal(false);
  private searchSubject = new Subject<string>();

  customerOverlayOptions = {
    listener: (_event: Event, options?: { type?: string }) => {
      if (options?.type === 'scroll') {
        return false;
      }
      return true;
    },
  };

  get couponDiscountLabel(): string {
    if (!this.coupon) return '';
    if (this.coupon.percentageCoupon) {
      const pct = this.coupon.percentageCoupon.percentage;
      const displayPct = pct <= 1 ? Math.round(pct * 100) : pct;
      return `${displayPct}% OFF`;
    }
    if (this.coupon.valueCoupon) {
      const val = Number(this.coupon.valueCoupon.value || 0);
      return `₱${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} OFF`;
    }
    return 'Special Discount';
  }

  getInitials(name: string, email: string): string {
    if (name && name.trim().length > 0) {
      const parts = name.trim().split(/\s+/);
      if (parts.length >= 2) {
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
      }
      return parts[0].slice(0, 2).toUpperCase();
    }
    if (email && email.length > 0) {
      return email.slice(0, 2).toUpperCase();
    }
    return 'CU';
  }

  getAvatarBg(str: string): string {
    const colors = [
      '#4f46e5',
      '#7c3aed',
      '#db2777',
      '#e11d48',
      '#d97706',
      '#059669',
      '#0891b2',
      '#2563eb',
    ];
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  }

  ngOnInit(): void {
    this.titleService.setTitle(`Coupon Details | ${this.brandThemeService.companyName()}`);
    this.couponId = this.route.snapshot.paramMap.get('coupon-id') ?? '';
    if (this.couponId) {
      this.loadCoupon(this.couponId);
    }

    // Set up debounced customer search
    this.searchSubject
      .pipe(
        debounceTime(250),
        distinctUntilChanged(),
        switchMap(query => {
          this.customersLoading = true;
          this.cdr.markForCheck();
          return this.customersApi.getAll({ query: query.trim() || undefined, page: 1 });
        })
      )
      .subscribe({
        next: res => {
          this.customerSuggestions = (res.customers || []).map(c => {
            const fullName = `${c.firstName ?? ''} ${c.lastName ?? ''}`.trim();
            const label = fullName || c.email;
            return {
              id: c.id,
              label,
              email: c.email,
              initials: this.getInitials(fullName, c.email),
              avatarBg: this.getAvatarBg(c.id || c.email),
              ordersCount: c.ordersCount || 0,
            };
          });
          this.customerCurrentPage = res.meta?.currentPage ?? 1;
          this.customerTotalPages = res.meta?.lastPage ?? 1;
          this.customerTotalRecords = res.meta?.total ?? this.customerSuggestions.length;
          this.customersLoading = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.customerSuggestions = [];
          this.customersLoading = false;
          this.cdr.markForCheck();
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
    this.customerSearchQuery = '';
    this.showGiveModal = true;
    this.loadInitialCustomers();
  }

  loadInitialCustomers(): void {
    this.customersLoading = true;
    this.cdr.markForCheck();

    this.customersApi.getAll({ page: 1 }).subscribe({
      next: res => {
        this.customerSuggestions = (res.customers || []).map(c => {
          const fullName = `${c.firstName ?? ''} ${c.lastName ?? ''}`.trim();
          const label = fullName || c.email;
          return {
            id: c.id,
            label,
            email: c.email,
            initials: this.getInitials(fullName, c.email),
            avatarBg: this.getAvatarBg(c.id || c.email),
            ordersCount: c.ordersCount || 0,
          };
        });
        this.customerCurrentPage = res.meta?.currentPage ?? 1;
        this.customerTotalPages = res.meta?.lastPage ?? 1;
        this.customerTotalRecords = res.meta?.total ?? this.customerSuggestions.length;
        this.customersLoading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.customerSuggestions = [];
        this.customersLoading = false;
        this.cdr.markForCheck();
      },
    });
  }

  loadMoreCustomers(): void {
    if (this.customersLoading || this.customerCurrentPage >= this.customerTotalPages) return;
    const nextPage = this.customerCurrentPage + 1;
    this.customersLoading = true;
    this.cdr.markForCheck();

    this.customersApi
      .getAll({ query: this.customerSearchQuery.trim() || undefined, page: nextPage })
      .subscribe({
        next: res => {
          const newItems = (res.customers || []).map(c => {
            const fullName = `${c.firstName ?? ''} ${c.lastName ?? ''}`.trim();
            const label = fullName || c.email;
            return {
              id: c.id,
              label,
              email: c.email,
              initials: this.getInitials(fullName, c.email),
              avatarBg: this.getAvatarBg(c.id || c.email),
              ordersCount: c.ordersCount || 0,
            };
          });
          this.customerSuggestions = [...this.customerSuggestions, ...newItems];
          this.customerCurrentPage = res.meta?.currentPage ?? nextPage;
          this.customerTotalPages = res.meta?.lastPage ?? this.customerTotalPages;
          this.customersLoading = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.customersLoading = false;
          this.cdr.markForCheck();
        },
      });
  }

  onSearchCustomerInput(value: string): void {
    this.customerSearchQuery = value;
    this.searchSubject.next(value);
  }

  clearSearchQuery(): void {
    this.customerSearchQuery = '';
    this.searchSubject.next('');
  }

  selectCustomer(customer: CustomerSuggestion): void {
    this.selectedCustomer = customer;
    this.cdr.markForCheck();
  }

  clearSelectedCustomer(): void {
    this.selectedCustomer = null;
    this.cdr.markForCheck();
  }

  setGiveQuantity(qty: number): void {
    this.giveQuantity = Math.max(1, qty);
    this.cdr.markForCheck();
  }

  isCustomerActiveUser(customerId: string, email: string): boolean {
    return this.activeUsers.some(
      u => (u.id && u.id === customerId) || (u.email && u.email.toLowerCase() === email.toLowerCase())
    );
  }

  onCustomerSearch(event: { query: string }): void {
    if (event.query.trim().length >= 1) {
      this.searchSubject.next(event.query.trim());
    } else {
      this.loadInitialCustomers();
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
            detail: `${res.given} copy/copies of "${res.couponCode}" successfully given to ${this.selectedCustomer?.label}.`,
          });
          // Refresh active users list and coupon overview immediately
          this.loadActiveUsers({ first: 0, rows: 5 });
          if (this.couponId) {
            this.loadCoupon(this.couponId);
          }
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
