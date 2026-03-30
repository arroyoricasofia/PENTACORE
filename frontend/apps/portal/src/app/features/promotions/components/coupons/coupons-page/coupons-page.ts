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
import { MenuItem, ConfirmationService, MessageService } from 'primeng/api';
import { MenuModule } from 'primeng/menu';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import {
  CouponFilterValues,
  CouponsFilterModal,
} from '../coupons-filter-modal/coupons-filter-modal';
import { CouponApiService } from '../../../services/coupon-api';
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
    MenuModule,
    ConfirmDialogModule,
    ToastModule,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './coupons-page.html',
  styleUrl: './coupons-page.scss',
})
export class CouponsPage implements OnInit {
  private titleService = inject(Title);
  private couponApi = inject(CouponApiService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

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
  filteredCoupons: any[] = [];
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

  onView(coupon: any): void {
    this.router.navigate(['/promotions/coupons', coupon.id]);
  }

  buildActionItems(coupon: any): MenuItem[] {
    return [
      {
        label: 'View Details',
        icon: 'pi pi-info-circle',
        command: () => this.onView(coupon),
      },
      {
        label: 'Edit',
        icon: 'pi pi-pencil',
        command: () => this.onEdit(coupon),
      },
      {
        label: 'Delete',
        icon: 'pi pi-trash',
        styleClass: 'menu-danger',
        command: () => this.onDelete(coupon),
      },
    ];
  }

  onEdit(coupon: any): void {
    this.router.navigate(['/promotions/coupons/create'], {
      queryParams: { mode: 'edit', id: coupon.id, returnUrl: '/promotions/coupons' },
    });
  }

  onDelete(coupon: any): void {
    this.confirmationService.confirm({
      message: 'Are you sure you want to delete this coupon? This cannot be undone.',
      header: 'Delete Coupon',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.couponApi.delete(coupon.id).subscribe({
          next: () => {
            this.coupons = this.coupons.filter((c) => c.id !== coupon.id);
            this.filteredCoupons = this.filteredCoupons.filter((c) => c.id !== coupon.id);
            this.messageService.add({
              severity: 'success',
              summary: 'Deleted',
              detail: 'Coupon deleted successfully',
            });
            this.cdr.detectChanges();
          },
          error: (err) => {
            console.error('Error deleting coupon', err);
            const errorMessage = err.error?.message || err.message || 'Failed to delete coupon';
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: errorMessage,
            });
          },
        });
      },
    });
  }
}
