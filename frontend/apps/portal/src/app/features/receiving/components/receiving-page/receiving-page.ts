import { Component, inject, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { AutoCompleteModule, AutoCompleteCompleteEvent } from 'primeng/autocomplete';
import { MenuModule } from 'primeng/menu';
import { MenuItem, MessageService } from 'primeng/api';
import { SelectModule } from 'primeng/select';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { ToastModule } from 'primeng/toast';
import { InventoryOrderApiService } from '../../services/inventory-order-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { InventoryOrder, InventoryOrderStatus, InventoryOrderType } from '@pentacore/models';
import { InventoryOrderIndexRequestRaw } from '@pentacore/validators';
import { Subject, takeUntil } from 'rxjs';

interface StatusTab {
  label: string;
  value: string;
  count: number;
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
    MenuModule,
    PaginatorModule,
    ToastModule,
  ],
  providers: [MessageService],
  templateUrl: './receiving-page.html',
  styleUrl: './receiving-page.scss',
})
export class ReceivingPage implements OnInit, OnDestroy {
  private router = inject(Router);
  private messageService = inject(MessageService);
  private route = inject(ActivatedRoute);
  private apiService = inject(InventoryOrderApiService);
  private warehouseApi = inject(WarehouseApiService);
  private cdr = inject(ChangeDetectorRef);
  private destroy$ = new Subject<void>();

  searchQuery = '';
  searchSuggestions: string[] = [];
  activeTab = 'all';
  selectedSort = 'Date';
  selectedWarehouse = 'all';

  pageSize = 20; // Backend limits to 20
  currentPage = 0;
  /**
   * Backend limitation: `InventoryOrdersService.inventoryOrdersIndex()`
   * returns a plain array with no total count metadata. The paginator's
   * totalRecords is estimated: if the backend returned a full page (20 items),
   * we assume at least one more page exists.
   */
  totalRecords = 0;
  paginatedOrders: InventoryOrder[] = [];

  sortMenuItems: MenuItem[] = [
    {
      label: 'Date',
      command: () => {
        this.selectedSort = 'Date';
        this.applyFilters();
      },
    },
    {
      label: 'Order ID',
      command: () => {
        this.selectedSort = 'Order ID';
        this.applyFilters();
      },
    },
    {
      label: 'Warehouse',
      command: () => {
        this.selectedSort = 'Warehouse';
        this.applyFilters();
      },
    },
  ];

  warehouseOptions = [
    { label: 'All Warehouses', value: 'all' },
  ];

  tabs: StatusTab[] = [
    { label: 'All', value: 'all', count: 0 },
    { label: 'Pending', value: 'pending', count: 0 },
    { label: 'Completed', value: 'completed', count: 0 },
    { label: 'Cancelled', value: 'cancelled', count: 0 },
  ];

  /** NOTE: Backend `InventoryOrderApiService.getAll()` returns a plain `InventoryOrder[]`
   * with no pre-computed per-status count metadata. Tab counts are intentionally
   * not displayed until the backend provides summary data in its response. */

  ngOnInit(): void {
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
    this.warehouseApi.getAll().pipe(takeUntil(this.destroy$)).subscribe({
      next: (warehouses) => {
        this.warehouseOptions = [
          { label: 'All Warehouses', value: 'all' },
          ...warehouses.map(w => ({ label: w.name, value: w.id as string }))
        ];
        this.cdr.detectChanges();
      }
    });
  }

  loadData(): void {
    const params: InventoryOrderIndexRequestRaw = {
      page: this.currentPage + 1,
    };

    if (this.activeTab !== 'all') {
      params.status = this.activeTab as InventoryOrderStatus;
    }

    if (this.selectedWarehouse !== 'all') {
      params.warehouse_id = this.selectedWarehouse;
    }

    this.apiService.getAll(params).pipe(takeUntil(this.destroy$)).subscribe((orders: InventoryOrder[]) => {
      this.paginatedOrders = orders;
      /**
       * Estimate total records for the paginator since the backend does not
       * return a total count. If a full page was returned, assume at least
       * one more page exists. Otherwise the current offset + count is the end.
       */
      if (orders.length === this.pageSize) {
        this.totalRecords = (this.currentPage + 2) * this.pageSize;
      } else {
        this.totalRecords = this.currentPage * this.pageSize + orders.length;
      }
      this.cdr.detectChanges();
    });
  }

  applyFilters(): void {
    this.currentPage = 0;
    this.loadData();
  }

  setTab(tab: string): void {
    this.activeTab = tab;
    this.applyFilters();
  }

  onSearch(event: AutoCompleteCompleteEvent): void {
    this.searchQuery = event.query;
  }

  onSearchClear(): void {
    this.searchQuery = '';
    this.applyFilters();
  }

  // eslint-disable-next-line @typescript-eslint/no-empty-function
  onFilter(): void {}

  onSuppliers(): void {
    this.router.navigate(['/receiving/suppliers']);
  }

  onAddNew(): void {
    this.router.navigate(['/receiving/create']);
  }

  onReviewAndConfirm(order: InventoryOrder): void {
    this.router.navigate(['/receiving/details'], { queryParams: { id: order.id } });
  }

  onViewDetails(order: InventoryOrder): void {
    this.router.navigate(['/receiving/details'], {
      queryParams: { id: order.id, view: 'true' },
    });
  }

  /**
   * Maps InventoryOrderStatus enum to display labels.
   * NOTE: No shared pipe exists in `shared/pipes/` for this mapping.
   * The InventoryOrderStatus enum returns raw slugs ('pending', 'shipped', etc.).
   * This remains a local UI concern until a shared pipe is introduced.
   */
  getStatusLabel(status: InventoryOrderStatus): string {
    switch (status) {
      case InventoryOrderStatus.PENDING:
        return 'Pending';
      case InventoryOrderStatus.SHIPPED:
        return 'Shipped';
      case InventoryOrderStatus.COMPLETED:
        return 'Completed';
      case InventoryOrderStatus.CANCELLED:
        return 'Cancelled';
      default:
        return status as string;
    }
  }

  /**
   * Returns the order type label ('Purchase Order' or 'Transfer Order').
   * NOTE: No shared pipe exists for InventoryOrderType mapping.
   */
  getOrderTypeLabel(order: InventoryOrder): string {
    switch (order.type) {
      case InventoryOrderType.PURCHASE:
        return 'Purchase Order';
      case InventoryOrderType.TRANSFER:
        return 'Transfer Order';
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
   * available on the detail (`show`) endpoint. This method renders the
   * order type as context until the backend adds source preloads to the index.
   */
  getSourceLabel(order: InventoryOrder): string {
    return this.getOrderTypeLabel(order);
  }

  getStatusClass(status: InventoryOrderStatus): string {
    switch (status) {
      case InventoryOrderStatus.PENDING:
        return 'statusPending';
      case InventoryOrderStatus.SHIPPED:
        return 'statusForArrival';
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
      case InventoryOrderStatus.COMPLETED:
        return 'dotGrey';
      case InventoryOrderStatus.CANCELLED:
        return 'dotRed';
      default:
        return '';
    }
  }

  onPageChange(event: PaginatorState): void {
    this.currentPage = event.page ?? 0;
    this.pageSize = event.rows ?? 20;
    this.loadData();
  }
}
