import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit, OnDestroy, ChangeDetectorRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { SelectModule } from 'primeng/select';
import { MultiSelectModule } from 'primeng/multiselect';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { MenuModule, Menu } from 'primeng/menu';
import { MenuItem, MessageService, ConfirmationService } from 'primeng/api';
import { MessageModule } from 'primeng/message';
import { Subject, Subscription } from 'rxjs';
import { debounceTime } from 'rxjs/operators';
import { CouponApiService } from '../../../services/coupon-api';
import { Coupon, CouponType, PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../../core/services/auth-service';
import { BrandThemeService } from '../../../../../core/services/brand-theme.service';

interface ExtendedCoupon extends Coupon {
  discountDisplay?: string;
  activeUsersCount?: number;
  activeUsers?: number;
}

@Component({
  selector: 'app-coupons-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableModule,
    ButtonModule,
    InputTextModule,
    InputGroupModule,
    InputGroupAddonModule,
    SelectModule,
    MultiSelectModule,
    ToastModule,
    ConfirmDialogModule,
    MenuModule,
    MessageModule,
  ],
  providers: [MessageService],
  templateUrl: './coupons-page.html',
  styleUrl: './coupons-page.scss',
})
export class CouponsPage implements OnInit, OnDestroy {
  @ViewChild('menu') menu!: Menu;

  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private couponApi = inject(CouponApiService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;

  coupons: ExtendedCoupon[] = [];
  loading = false;
  apiError: string | null = null;
  totalRecords = 0;
  actionItems: MenuItem[] = [];

  searchValue = '';
  couponType: CouponType | null = null;
  status: ('ACTIVE' | 'INACTIVE')[] | null = null;
  visibility: 'private' | 'public' | null = null;

  private searchSubject = new Subject<void>();
  private searchSub?: Subscription;

  readonly couponTypeOptions = [
    { label: 'Percentage Discount', value: CouponType.PERCENTAGE },
    { label: 'Fixed Amount Discount', value: CouponType.VALUE },
  ];

  readonly statusOptions = [
    { label: 'Active', value: 'ACTIVE' as const },
    { label: 'Inactive', value: 'INACTIVE' as const },
  ];

  readonly visibilityOptions = [
    { label: 'Private (hidden from public)', value: 'private' as const },
    { label: 'Public', value: 'public' as const },
  ];

  ngOnInit(): void {
    this.titleService.setTitle(`Coupons | ${this.brandThemeService.companyName()}`);
    this.loadCoupons();

    this.searchSub = this.searchSubject.pipe(debounceTime(300)).subscribe(() => {
      this.loadCoupons();
    });
  }

  ngOnDestroy(): void {
    this.searchSub?.unsubscribe();
  }

  loadCoupons(): void {
    this.loading = true;
    this.apiError = null;

    const params = {
      query: this.searchValue.trim() || undefined,
      page: 1,
      pageSize: 50,
      type: this.couponType || undefined,
      status: this.status?.length ? this.status : undefined,
      isPrivate:
        this.visibility === 'private' ? true : this.visibility === 'public' ? false : undefined,
    };

    this.couponApi.getAll(params).subscribe({
      next: res => {
        const rawRes = res as unknown as { coupons?: ExtendedCoupon[]; data?: ExtendedCoupon[] };
        const rawCoupons = rawRes.coupons || rawRes.data || [];

        this.coupons = rawCoupons.map(c => {
          let discountDisplay = '₱0.00';
          if (c.percentageCoupon) {
            const rawPct = parseFloat(c.percentageCoupon.percentage || '0');
            const pct = rawPct <= 1 ? rawPct * 100 : rawPct;
            discountDisplay = `${pct}%`;
          } else if (c.valueCoupon) {
            discountDisplay = `₱${parseFloat(c.valueCoupon.value || '0').toFixed(2)}`;
          }

          return {
            ...c,
            discountDisplay,
            activeUsersCount: c.activeUsers || 0,
          } as ExtendedCoupon;
        });

        this.totalRecords = res.meta?.total || this.coupons.length;
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: err => {
        console.error('Error loading coupons', err);
        this.apiError = err.error?.message || 'Failed to load coupons. Please try again.';
        this.loading = false;
        this.cdr.markForCheck();
      },
    });
  }

  onSearchInput(): void {
    this.searchSubject.next();
  }

  onSearchClear(): void {
    this.searchValue = '';
    this.loadCoupons();
  }

  onFilterChange(): void {
    this.loadCoupons();
  }

  hasActiveFilters(): boolean {
    return !!(this.searchValue || this.couponType || this.status?.length || this.visibility);
  }

  clearFilters(): void {
    this.searchValue = '';
    this.couponType = null;
    this.status = null;
    this.visibility = null;
    this.loadCoupons();
  }

  onCreateCoupon(): void {
    this.router.navigate(['/promotions/coupons/create'], {
      queryParams: { returnUrl: '/promotions/coupons' },
    });
  }

  onView(coupon: Coupon): void {
    this.router.navigate(['/promotions/coupons', coupon.id]);
  }

  onShowMenu(event: MouseEvent, coupon: Coupon): void {
    this.actionItems = this.buildActionItems(coupon);
    this.menu.toggle(event);
  }

  buildActionItems(coupon: Coupon): MenuItem[] {
    return [
      {
        label: 'View',
        icon: 'pi pi-eye',
        command: () => this.onView(coupon),
      },
      {
        label: 'Delete',
        icon: 'pi pi-trash',
        visible: this.authService.hasPermission(PermissionAction.COUPON_MANAGE),
        command: () => this.onDelete(coupon),
      },
    ];
  }

  onDelete(coupon: Coupon): void {
    this.confirmationService.confirm({
      message: `Are you sure you want to delete coupon "${coupon.code}"?`,
      header: 'Confirm Delete',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.couponApi.delete(coupon.id).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Deleted',
              detail: 'Coupon deleted successfully',
            });
            this.loadCoupons();
          },
          error: err => {
            console.error('Error deleting coupon', err);
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Failed to delete coupon',
            });
          },
        });
      },
    });
  }
}
