import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit, ChangeDetectorRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { MenuModule, Menu } from 'primeng/menu';
import { MenuItem, MessageService, ConfirmationService } from 'primeng/api';
import { MessageModule } from 'primeng/message';
import {
  CouponFilterValues,
  CouponsFilterModal,
} from '../coupons-filter-modal/coupons-filter-modal';
import { CouponApiService } from '../../../services/coupon-api';
import { Coupon, PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../../core/services/auth-service';
import {BrandThemeService} from '../../../../../core/services/brand-theme.service';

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
    TableModule,
    ButtonModule,
    InputTextModule,
    AutoCompleteModule,
    InputGroupModule,
    InputGroupAddonModule,
    ToastModule,
    ConfirmDialogModule,
    MenuModule,
    MessageModule,
    CouponsFilterModal,
  ],
  providers: [MessageService],
  templateUrl: './coupons-page.html',
  styleUrl: './coupons-page.scss',
})
export class CouponsPage implements OnInit {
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

  coupons: Coupon[] = [];
  loading = false;
  apiError: string | null = null;
  totalRecords = 0;
  showFilterDialog = false;
  filteredCoupons: Coupon[] = [];
  suggestions: string[] = [];
  actionItems: MenuItem[] = [];

  ngOnInit(): void {
    this.titleService.setTitle(`Coupons | ${this.brandThemeService.companyName()}`);
    this.loadCoupons();
  }

  loadCoupons(query?: string): void {
    this.loading = true;
    this.apiError = null;
    this.couponApi.getAll({ query, page: 1, pageSize: 50 }).subscribe({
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
        this.filteredCoupons = [...this.coupons];
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: err => {
        console.error('Error loading coupons', err);
        this.apiError = err.error?.message || 'Failed to load coupons. Please try again.';
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }

  onFilterApplied(filter: CouponFilterValues): void {
    let result = [...this.coupons];

    if (filter.couponType) {
      result = result.filter(c => c.couponType === filter.couponType);
    }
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
