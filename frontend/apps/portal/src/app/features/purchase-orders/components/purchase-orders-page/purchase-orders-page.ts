import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputTextModule } from 'primeng/inputtext';
import { MessageService } from 'primeng/api';
import { SelectModule } from 'primeng/select';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { ToastModule } from 'primeng/toast';
import { SkeletonModule } from 'primeng/skeleton';
import { PurchaseRequisitionsApiService } from '../../services/purchase-requisitions-api.service';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import {
  PurchaseRequisition,
  PurchaseRequisitionStatus,
  PermissionAction,
} from '@pentacore/models';
import { Subject, Subscription, takeUntil } from 'rxjs';
import { debounceTime } from 'rxjs/operators';
import { AuthService } from '../../../../core/services/auth-service';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';

interface StatusTab {
  label: string;
  value: string;
  count?: number;
}

@Component({
  selector: 'app-purchase-orders-page',
  standalone: true,
  imports: [
    CommonModule,
    DatePipe,
    FormsModule,
    ButtonModule,
    InputGroupModule,
    InputGroupAddonModule,
    InputTextModule,
    SelectModule,
    PaginatorModule,
    ToastModule,
    SkeletonModule,
  ],
  providers: [MessageService],
  templateUrl: './purchase-orders-page.html',
  styleUrl: './purchase-orders-page.scss',
})
export class PurchaseOrdersPage implements OnInit, OnDestroy {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private apiService = inject(PurchaseRequisitionsApiService);
  private warehouseApi = inject(WarehouseApiService);
  private messageService = inject(MessageService);
  protected authService = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);
  private destroy$ = new Subject<void>();

  searchQuery = '';
  private searchSubject = new Subject<void>();
  private searchSub?: Subscription;

  activeTab = 'all';
  selectedWarehouse = 'all';
  selectedPaymentStatus = 'all';

  paymentStatusOptions = [
    { label: 'All Payments', value: 'all' },
    { label: 'Unpaid', value: 'unpaid' },
    { label: 'Paid', value: 'paid' },
  ];

  pageSize = 20;
  first = 0;
  totalRecords = 0;
  paginatedOrders: PurchaseRequisition[] = [];
  isLoading = true;
  skeletonItems = [1, 2, 3, 4, 5];

  readonly RequisitionStatus = PurchaseRequisitionStatus;
  readonly PermissionAction = PermissionAction;

  warehouseOptions = [{ label: 'All Warehouses', value: 'all' }];

  tabs: StatusTab[] = [
    { label: 'All', value: 'all' },
    { label: 'Pending', value: 'pending' },
    { label: 'Ordered', value: 'ordered' },
    { label: 'Received', value: 'received' },
    { label: 'Completed', value: 'completed' },
    { label: 'Cancelled', value: 'cancelled' },
  ];

  ngOnInit(): void {
    this.titleService.setTitle(`Purchase Requests | ${this.brandThemeService.companyName()}`);
    this.loadWarehouses();
    this.loadData();
    this.showRouteToast();

    this.searchSub = this.searchSubject.pipe(debounceTime(300)).subscribe(() => {
      this.applyFilters();
    });
  }

  ngOnDestroy(): void {
    this.searchSub?.unsubscribe();
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadWarehouses(): void {
    this.warehouseApi
      .getAll()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: warehouses => {
          const isRestricted = this.authService.isWarehouseRestricted();
          const allowedIds = this.authService.allowedWarehouseIds() || [];

          const filtered = isRestricted
            ? warehouses.filter(w => allowedIds.includes(w.id))
            : warehouses;

          const options = filtered.map(w => ({ label: w.name, value: w.id as string }));

          if (filtered.length > 1) {
            this.warehouseOptions = [{ label: 'All Warehouses', value: 'all' }, ...options];
          } else {
            this.warehouseOptions = options;
            if (filtered.length === 1) {
              this.selectedWarehouse = filtered[0].id;
              this.loadData();
            }
          }
          this.cdr.markForCheck();
        },
      });
  }

  loadData(): void {
    this.isLoading = true;
    const page = Math.floor(this.first / this.pageSize) + 1;

    const params: Record<string, unknown> = {
      page,
      pageSize: this.pageSize,
    };

    if (this.activeTab !== 'all') {
      params['status'] = this.activeTab;
    }

    if (this.selectedWarehouse !== 'all') {
      params['warehouseId'] = this.selectedWarehouse;
    }

    if (this.selectedPaymentStatus !== 'all') {
      params['paymentStatus'] = this.selectedPaymentStatus;
    }

    if (this.searchQuery && this.searchQuery.trim() !== '') {
      params['query'] = this.searchQuery.trim();
    }

    this.apiService
      .getRequisitions(params)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: response => {
          this.paginatedOrders = response.data ?? [];
          this.totalRecords = response.meta?.total ?? 0;

          // Update tab counts - Only show for Pending
          this.tabs = this.tabs.map(tab => {
            if (tab.value === 'pending') return { ...tab, count: response.pendingCount };
            return { ...tab, count: undefined };
          });

          this.isLoading = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.isLoading = false;
          this.cdr.markForCheck();
        },
      });
  }

  applyFilters(): void {
    this.first = 0;
    this.loadData();
  }

  setTab(tab: string): void {
    this.activeTab = tab;
    this.applyFilters();
  }

  onSearchInput(): void {
    this.searchSubject.next();
  }

  onSearchClear(): void {
    this.searchQuery = '';
    this.applyFilters();
  }

  onAddNew(): void {
    const whId = this.selectedWarehouse !== 'all' ? this.selectedWarehouse : undefined;
    this.router.navigate(['/purchase-orders/create'], {
      queryParams: whId ? { warehouse_id: whId } : undefined,
    });
  }

  onReviewAndConfirm(order: PurchaseRequisition): void {
    this.router.navigate(['/purchase-orders', order.id, 'details']);
  }

  onViewDetails(order: PurchaseRequisition): void {
    this.router.navigate(['/purchase-orders', order.id, 'details'], {
      queryParams: { view: 'true' },
    });
  }

  getPaymentStatusLabel(value: string): string {
    const found = this.paymentStatusOptions.find(o => o.value === value);
    return found ? found.label : 'All Payments';
  }

  getStatusLabel(status: string): string {
    switch (status) {
      case PurchaseRequisitionStatus.PENDING:
        return 'Pending';
      case PurchaseRequisitionStatus.ORDERED:
        return 'Ordered';
      case PurchaseRequisitionStatus.RECEIVED:
        return 'Received';
      case PurchaseRequisitionStatus.COMPLETED:
        return 'Completed';
      case PurchaseRequisitionStatus.CANCELLED:
        return 'Cancelled';
      default:
        return status;
    }
  }

  getStatusClass(status: string): string {
    switch (status) {
      case PurchaseRequisitionStatus.PENDING:
        return 'statusPending';
      case PurchaseRequisitionStatus.ORDERED:
        return 'statusOrdered';
      case PurchaseRequisitionStatus.RECEIVED:
        return 'statusReceived';
      case PurchaseRequisitionStatus.COMPLETED:
        return 'statusCompleted';
      case PurchaseRequisitionStatus.CANCELLED:
        return 'statusCancelled';
      default:
        return '';
    }
  }

  getDotClass(status: string): string {
    switch (status) {
      case PurchaseRequisitionStatus.PENDING:
        return 'dotYellow';
      case PurchaseRequisitionStatus.ORDERED:
        return 'dotBlue';
      case PurchaseRequisitionStatus.RECEIVED:
        return 'dotPurple';
      case PurchaseRequisitionStatus.COMPLETED:
        return 'dotGreen';
      case PurchaseRequisitionStatus.CANCELLED:
        return 'dotRed';
      default:
        return '';
    }
  }

  onPageChange(event: PaginatorState): void {
    const newFirst = event.first ?? 0;
    const newPageSize = event.rows ?? 20;

    if (this.first === newFirst && this.pageSize === newPageSize) {
      return;
    }

    this.first = newFirst;
    this.pageSize = newPageSize;
    this.loadData();
  }

  private showRouteToast(): void {
    const toast = this.route.snapshot.queryParamMap.get('toast');
    const messages: Record<
      string,
      { severity: 'success' | 'info'; summary: string; detail: string }
    > = {
      'requisition-created': {
        severity: 'success',
        summary: 'Request Created',
        detail: 'The purchase request was created successfully.',
      },
      'purchase-order-created': {
        severity: 'success',
        summary: 'Purchase Order Created',
        detail: 'The purchase order was created successfully.',
      },
      'requisition-cancelled': {
        severity: 'info',
        summary: 'Request Cancelled',
        detail: 'The request was cancelled successfully.',
      },
    };

    if (!toast || !messages[toast]) {
      return;
    }

    setTimeout(() => {
      this.messageService.add({
        ...messages[toast],
        life: 4000,
      });
      this.cdr.markForCheck();
    });

    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { toast: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
