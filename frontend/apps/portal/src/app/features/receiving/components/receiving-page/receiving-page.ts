import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { AutoCompleteModule, AutoCompleteCompleteEvent } from 'primeng/autocomplete';
import { MessageService } from 'primeng/api';
import { SelectModule } from 'primeng/select';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { ToastModule } from 'primeng/toast';
import { InventoryOrderApiService } from '../../services/inventory-order-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import {
  InventoryOrder,
  InventoryOrderStatus,
  InventoryOrderType,
  ReceivingStatus,
  PermissionAction,
} from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import { InventoryOrderIndexRequestRaw } from '@pentacore/validators';
import { debounceTime, distinctUntilChanged, Subject, takeUntil, finalize } from 'rxjs';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

interface StatusTab {
  label: string;
  value: string;
  count?: number;
}

@Component({
  selector: 'app-receiving-page',
  imports: [
    CommonModule,
    DatePipe,
    FormsModule,
    ButtonModule,
    InputGroupModule,
    InputGroupAddonModule,
    AutoCompleteModule,
    SelectModule,
    PaginatorModule,
    ToastModule,
  ],
  providers: [MessageService],
  templateUrl: './receiving-page.html',
  styleUrl: './receiving-page.scss',
})
export class ReceivingPage implements OnInit, OnDestroy {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);

  private router = inject(Router);
  private messageService = inject(MessageService);
  private route = inject(ActivatedRoute);
  private apiService = inject(InventoryOrderApiService);
  private warehouseApi = inject(WarehouseApiService);
  protected authService = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);
  private destroy$ = new Subject<void>();
  private searchSubject = new Subject<string>();

  searchQuery = '';
  searchSuggestions: string[] = [];
  activeTab = 'all';
  selectedWarehouse = 'all';

  pageSize = 20;
  first = 0;
  totalRecords = 0;
  paginatedOrders: InventoryOrder[] = [];
  loading = false;

  warehouseOptions = [{ label: 'All Warehouses', value: 'all' }];

  tabs: StatusTab[] = [
    { label: 'All', value: 'all' },
    { label: 'Pending', value: 'pending', count: 0 },
    { label: 'Completed', value: 'completed' },
    { label: 'For Approval', value: 'for_approval' },
    { label: 'Cancelled', value: 'cancelled' },
  ];

  /**
   * Expose InventoryOrderStatus enum to the template so HTML can reference
   * enum constants (e.g. `OrderStatus.PENDING`) instead of string literals.
   */
  readonly OrderStatus = InventoryOrderStatus;
  readonly OrderType = InventoryOrderType;
  readonly PermissionAction = PermissionAction;

  /** NOTE: Backend `InventoryOrderApiService.getAll()` returns a plain `InventoryOrder[]`
   * with no pre-computed per-status count metadata. Tab counts are intentionally
   * not displayed until the backend provides summary data in its response. */

  ngOnInit(): void {
    this.titleService.setTitle(`Receiving | ${this.brandThemeService.companyName()}`);

    this.searchSubject
      .pipe(debounceTime(400), distinctUntilChanged(), takeUntil(this.destroy$))
      .subscribe(() => {
        this.applyFilters();
      });

    this.loadWarehouses();
    this.loadData();

    const messages: Record<string, { severity: string; summary: string; detail: string }> = {
      created: {
        severity: 'success',
        summary: 'Request Created',
        detail: 'Receiving request has been successfully created.',
      },
      'order-confirmed': {
        severity: 'success',
        summary: 'Order Confirmed',
        detail: 'The purchase order has been successfully confirmed.',
      },
      'transfer-confirmed': {
        severity: 'success',
        summary: 'Transfer Confirmed',
        detail: 'The transfer order has been successfully confirmed.',
      },
      'return-confirmed': {
        severity: 'success',
        summary: 'Return Confirmed',
        detail: 'The customer return has been successfully confirmed.',
      },
      'order-cancelled': {
        severity: 'success',
        summary: 'Order Cancelled',
        detail: 'The inventory order has been cancelled.',
      },
    };

    const toast = this.route.snapshot.queryParamMap.get('toast');
    if (toast && messages[toast]) {
      this.messageService.add({ ...messages[toast], life: 4000 });
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadWarehouses(): void {
    const warehouses$ = this.authService.hasPermission(PermissionAction.WAREHOUSE_READ)
      ? this.warehouseApi.getAll()
      : this.warehouseApi.getMyWarehouses();

    warehouses$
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
          this.cdr.detectChanges();
        },
      });
  }

  loadData(): void {
    const params: InventoryOrderIndexRequestRaw = {
      page: Math.floor(this.first / this.pageSize) + 1,
      page_size: this.pageSize,
    };

    if (this.activeTab !== 'all') {
      params.status = this.activeTab as InventoryOrderStatus;
    }

    if (this.selectedWarehouse !== 'all') {
      params.warehouse_id = this.selectedWarehouse;
    }

    if (this.searchQuery && this.searchQuery.trim()) {
      params.name = this.searchQuery.trim();
    }

    this.loading = true;
    this.cdr.detectChanges();

    this.apiService
      .getAll(params)
      .pipe(
        finalize(() => {
          this.loading = false;
          this.cdr.detectChanges();
        }),
        takeUntil(this.destroy$)
      )
      .subscribe(response => {
        this.paginatedOrders = response.orders ?? [];
        this.totalRecords = response.meta?.total ?? 0;
        const pendingTab = this.tabs.find(t => t.value === 'pending');
        if (pendingTab) {
          pendingTab.count = response.summary?.pendingCount ?? 0;
        }
        this.cdr.detectChanges();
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

  onSearch(event: AutoCompleteCompleteEvent): void {
    this.searchQuery = event.query;
    this.searchSubject.next(this.searchQuery);
  }

  onSearchChange(): void {
    this.searchSubject.next(this.searchQuery);
  }

  onSearchClear(): void {
    this.searchQuery = '';
    this.applyFilters();
  }

  onSuppliers(): void {
    // this.router.navigate(['/receiving/suppliers']);
  }

  onAddNew(): void {
    this.router.navigate(['/receiving/create']);
  }

  onReviewAndConfirm(order: InventoryOrder): void {
    this.router.navigate(['/receiving', order.id, 'details']);
  }

  onViewDetails(order: InventoryOrder): void {
    const isFinished =
      order.status === InventoryOrderStatus.COMPLETED ||
      order.status === InventoryOrderStatus.CANCELLED;
    this.router.navigate(
      ['/receiving', order.id, 'details'],
      isFinished ? { queryParams: { view: 'true' } } : undefined
    );
  }

  /**
   * Maps InventoryOrderStatus enum to human-readable display labels.
   * NOTE: No shared pipe exists in `shared/pipes/` for this mapping.
   * Uses the exact enum values from `packages/models/src/Enums/inventory_order_status.ts`.
   */
  getStatusLabel(status: InventoryOrderStatus): string {
    switch (status) {
      case InventoryOrderStatus.PENDING:
        return 'Pending';
      case InventoryOrderStatus.SHIPPED:
        return 'For Arrival';
      case InventoryOrderStatus.RECEIVED:
        return 'Pending Confirmation';
      case InventoryOrderStatus.COMPLETED:
        return 'Completed';
      case InventoryOrderStatus.CANCELLED:
        return 'Cancelled';
      default:
        return status;
    }
  }

  /**
   * Returns the order type label ('Purchase Order' or 'Transfer Order').
   * Uses the exact enum values from `packages/models/src/Enums/inventory_order_type.ts`.
   */
  getOrderTypeLabel(order: InventoryOrder): string {
    switch (order.type) {
      case InventoryOrderType.PURCHASE:
        return 'Purchase Order';
      case InventoryOrderType.TRANSFER:
        return 'Transfer Order';
      case InventoryOrderType.RETURN:
        return 'Customer Return';
      default:
        return order.type;
    }
  }

  /**
   * Returns the source label for the order in the list view.
   *
   * Backend limitation: `inventoryOrdersIndex` only preloads `warehouse`.
   * Neither `purchaseOrder` (with supplier) nor `transferOrder` (with
   * fromWarehouse) are preloaded in the index query. Source info is only
   * available on the detail (`show`) endpoint. This method attempts to read
   * the correct fields from the InventoryOrder DTO directly.
   */
  getSourceLabel(order: InventoryOrder): string {
    if (order.type === InventoryOrderType.PURCHASE) {
      return 'Purchase Order';
    } else if (order.type === InventoryOrderType.TRANSFER) {
      return (
        order.transferOrder?.fromWarehouse?.name ||
        order.transferOrder?.fromWarehouseId ||
        order.type
      );
    } else if (order.type === InventoryOrderType.RETURN) {
      return 'Customer Return';
    }
    return 'Unknown Source';
  }

  getStatusClass(status: InventoryOrderStatus): string {
    switch (status) {
      case InventoryOrderStatus.PENDING:
        return 'statusPending';
      case InventoryOrderStatus.SHIPPED:
        return 'statusForArrival';
      case InventoryOrderStatus.RECEIVED:
        return 'statusReceived';
      case InventoryOrderStatus.COMPLETED:
        return 'statusCompleted';
      case InventoryOrderStatus.CANCELLED:
        return 'statusCancelled';
      default:
        return '';
    }
  }

  getDotClass(status: InventoryOrderStatus): string {
    switch (status) {
      case InventoryOrderStatus.PENDING:
        return 'dotYellow';
      case InventoryOrderStatus.SHIPPED:
        return 'dotGreen';
      case InventoryOrderStatus.RECEIVED:
        return 'dotPurple';
      case InventoryOrderStatus.COMPLETED:
        return 'dotGrey';
      case InventoryOrderStatus.CANCELLED:
        return 'dotRed';
      default:
        return '';
    }
  }

  onPageChange(event: PaginatorState): void {
    const newFirst = event.first ?? 0;
    const newPageSize = event.rows ?? 20;

    // Guard against duplicate/spurious events caused by dual paginators
    if (this.first === newFirst && this.pageSize === newPageSize) {
      return;
    }

    this.first = newFirst;
    this.pageSize = newPageSize;
    this.loadData();
  }

  getReceivingStatusLabel(status: ReceivingStatus): string {
    switch (status) {
      case ReceivingStatus.FULL:
        return 'Full';
      case ReceivingStatus.SHORTAGE:
        return 'Shortage';
      case ReceivingStatus.OVERAGE:
        return 'Overage';
      case ReceivingStatus.DAMAGED:
        return 'Damaged';
      case ReceivingStatus.MULTIPLE_DISCREPANCIES:
        return 'Multiple Discrepancies';
      default:
        return status;
    }
  }

  /**
   * Receiving can only be initiated if:
   * - For Purchase Orders & Returns: status is PENDING or SHIPPED.
   * - For Transfer Orders: the origin warehouse has already released and dispatched
   *   the shipment (status must be SHIPPED / in transit). Pending transfer orders
   *   are awaiting dispatch from the origin warehouse and cannot be received yet.
   */
  canInitiateReceiving(order: InventoryOrder): boolean {
    if (order.type === InventoryOrderType.TRANSFER) {
      return order.status === InventoryOrderStatus.SHIPPED;
    }
    return (
      order.status === InventoryOrderStatus.PENDING ||
      order.status === InventoryOrderStatus.SHIPPED
    );
  }

  getCombinedStatusLabel(order: InventoryOrder): string {
    if (order.type === InventoryOrderType.TRANSFER && order.status === InventoryOrderStatus.PENDING) {
      return 'Pending Dispatch';
    }
    const base = this.getStatusLabel(order.status);
    if (order.status === InventoryOrderStatus.COMPLETED && order.receivingStatus) {
      return `${base} - ${this.getReceivingStatusLabel(order.receivingStatus)}`;
    }
    return base;
  }
}
