import { Component, inject, OnInit } from '@angular/core';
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

export type OrderStatus = 'forArrival' | 'pending' | 'completed' | 'cancelled';

export interface ReceivingOrder {
  id: string;
  orderId: string;
  warehouse: string;
  expectedArrival: Date;
  itemCount: number;
  unitCount: number;
  status: OrderStatus;
}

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
export class ReceivingPage implements OnInit {
  private router = inject(Router);
  private messageService = inject(MessageService);
  private route = inject(ActivatedRoute);

  searchQuery = '';
  searchSuggestions: string[] = [];
  activeTab = 'all';
  selectedSort = 'Date';
  selectedWarehouse = 'All Warehouses';

  pageSize = 10;
  currentPage = 0;
  paginatedOrders: ReceivingOrder[] = [];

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
    { label: 'All Warehouses', value: 'All Warehouses' },
    { label: 'Warehouse A', value: 'Warehouse A' },
    { label: 'Warehouse B', value: 'Warehouse B' },
  ];

  allOrders: ReceivingOrder[] = [
    {
      id: '1',
      orderId: 'PO-2025-4234',
      warehouse: 'Warehouse A',
      expectedArrival: new Date('2025-12-20'),
      itemCount: 12,
      unitCount: 145,
      status: 'forArrival',
    },
    {
      id: '2',
      orderId: 'PO-2025-4234',
      warehouse: 'Warehouse B',
      expectedArrival: new Date('2025-12-20'),
      itemCount: 12,
      unitCount: 145,
      status: 'forArrival',
    },
    {
      id: '3',
      orderId: 'TO-2025-5936',
      warehouse: 'Warehouse A',
      expectedArrival: new Date('2025-12-20'),
      itemCount: 12,
      unitCount: 145,
      status: 'cancelled',
    },
    {
      id: '4',
      orderId: 'TO-2025-5936',
      warehouse: 'Warehouse B',
      expectedArrival: new Date('2025-12-20'),
      itemCount: 12,
      unitCount: 145,
      status: 'completed',
    },
    {
      id: '5',
      orderId: 'TO-2025-5936',
      warehouse: 'Warehouse A',
      expectedArrival: new Date('2025-12-20'),
      itemCount: 12,
      unitCount: 145,
      status: 'completed',
    },
    {
      id: '6',
      orderId: 'TO-2025-5936',
      warehouse: 'Warehouse B',
      expectedArrival: new Date('2025-12-20'),
      itemCount: 12,
      unitCount: 145,
      status: 'completed',
    },
    {
      id: '7',
      orderId: 'TO-2025-5936',
      warehouse: 'Warehouse A',
      expectedArrival: new Date('2025-12-20'),
      itemCount: 12,
      unitCount: 145,
      status: 'completed',
    },
  ];

  filteredOrders: ReceivingOrder[] = [];
  tabs: StatusTab[] = [];

  ngOnInit(): void {
    this.applyFilters();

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

  applyFilters(): void {
    const q = (typeof this.searchQuery === 'string' ? this.searchQuery : '').toLowerCase();
    let result = [...this.allOrders];

    if (q.trim()) {
      result = result.filter(
        o => o.orderId.toLowerCase().includes(q) || o.warehouse.toLowerCase().includes(q)
      );
    }

    if (this.selectedWarehouse !== 'All Warehouses') {
      result = result.filter(o => o.warehouse === this.selectedWarehouse);
    }

    // Sort
    if (this.selectedSort === 'Date') {
      result.sort((a, b) => b.expectedArrival.getTime() - a.expectedArrival.getTime());
    } else if (this.selectedSort === 'Order ID') {
      result.sort((a, b) => a.orderId.localeCompare(b.orderId));
    } else if (this.selectedSort === 'Warehouse') {
      result.sort((a, b) => a.warehouse.localeCompare(b.warehouse));
    }

    // Build tab counts from full unfiltered list
    const all = this.allOrders;
    this.tabs = [
      { label: 'All', value: 'all', count: all.length },
      {
        label: 'Pending',
        value: 'pending',
        count: all.filter(o => o.status === 'forArrival').length,
      },
      {
        label: 'Completed',
        value: 'completed',
        count: all.filter(o => o.status === 'completed').length,
      },
      {
        label: 'Cancelled',
        value: 'cancelled',
        count: all.filter(o => o.status === 'cancelled').length,
      },
    ];

    // Filter by tab
    if (this.activeTab === 'pending') {
      result = result.filter(o => o.status === 'forArrival');
    } else if (this.activeTab === 'completed') {
      result = result.filter(o => o.status === 'completed');
    } else if (this.activeTab === 'cancelled') {
      result = result.filter(o => o.status === 'cancelled');
    }

    this.filteredOrders = result;
    this.currentPage = 0;
    this.updatePagination();
  }

  setTab(tab: string): void {
    this.activeTab = tab;
    this.applyFilters();
  }

  onSearch(event: AutoCompleteCompleteEvent): void {
    const q = event.query.toLowerCase();
    const matches = new Set<string>();
    this.allOrders.forEach(o => {
      if (o.orderId.toLowerCase().includes(q)) matches.add(o.orderId);
      if (o.warehouse.toLowerCase().includes(q)) matches.add(o.warehouse);
    });
    this.searchSuggestions = Array.from(matches);
    this.searchQuery = event.query;
    this.applyFilters();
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

  onReviewAndConfirm(order: ReceivingOrder): void {
    this.router.navigate(['/receiving/details'], { queryParams: { id: order.id } });
  }

  onViewDetails(order: ReceivingOrder): void {
    this.router.navigate(['/receiving/details'], {
      queryParams: { id: order.id, view: 'true' }, // ✅ add view flag
    });
  }

  getStatusLabel(status: OrderStatus): string {
    switch (status) {
      case 'forArrival':
        return 'For Arrival';
      case 'pending':
        return 'Pending';
      case 'completed':
        return 'Completed';
      case 'cancelled':
        return 'Cancelled';
    }
  }

  getStatusClass(status: OrderStatus): string {
    switch (status) {
      case 'forArrival':
        return 'statusForArrival';
      case 'pending':
        return 'statusPending';
      case 'completed':
        return 'statusCompleted';
      case 'cancelled':
        return 'statusCancelled';
    }
  }

  getDotClass(status: OrderStatus): string {
    switch (status) {
      case 'forArrival':
        return 'dotGreen';
      case 'pending':
        return 'dotYellow';
      case 'completed':
        return 'dotGrey';
      case 'cancelled':
        return 'dotRed';
    }
  }

  // Add these two methods
  updatePagination(): void {
    const start = this.currentPage * this.pageSize;
    this.paginatedOrders = this.filteredOrders.slice(start, start + this.pageSize);
  }

  onPageChange(event: PaginatorState): void {
    this.currentPage = event.page ?? 0;
    this.pageSize = event.rows ?? 10;
    this.updatePagination();
  }
}
