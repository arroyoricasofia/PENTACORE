import { Component, inject, OnInit, OnDestroy } from '@angular/core';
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
import { InventoryOrder, InventoryOrderStatus } from '@pentacore/models';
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
  private destroy$ = new Subject<void>();

  searchQuery = '';
  searchSuggestions: string[] = [];
  activeTab = 'all';
  selectedSort = 'Date';
  selectedWarehouse = 'all';

  pageSize = 20; // Backend limits to 20
  currentPage = 0;
  paginatedOrders: InventoryOrder[] = [];
  allLoadedOrders: InventoryOrder[] = []; // Used for local tab counts if we fetch all or just keep track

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

    this.apiService.getAll(params).pipe(takeUntil(this.destroy$)).subscribe((response: any) => {
      const orders = (response as any).data || response;
      this.paginatedOrders = orders;
      this.updateTabCounts(orders);
    });
  }

  updateTabCounts(orders: InventoryOrder[]): void {
    if (this.activeTab === 'all' && this.selectedWarehouse === 'all') {
       this.allLoadedOrders = orders;
       this.tabs = [
         { label: 'All', value: 'all', count: orders.length },
         { label: 'Pending', value: 'pending', count: orders.filter(o => o.status === InventoryOrderStatus.PENDING).length },
         { label: 'Completed', value: 'completed', count: orders.filter(o => o.status === InventoryOrderStatus.COMPLETED).length },
         { label: 'Cancelled', value: 'cancelled', count: orders.filter(o => o.status === InventoryOrderStatus.CANCELLED).length },
       ];
    }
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

  onFilter(): void {
    console.log('Open filter modal');
  }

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
