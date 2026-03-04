import { Component, OnInit, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { AutoCompleteModule, AutoCompleteCompleteEvent } from 'primeng/autocomplete';
import { SelectModule } from 'primeng/select';
import { MenuModule } from 'primeng/menu';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { MenuItem } from 'primeng/api';

export type AdjustmentStatus = 'forApproval' | 'approved' | 'cancelled';

export interface AdjustmentItem {
  id: string;
  productName: string;
  variant: string;
  type: string; // 'Damaged' | 'Semi Damaged' | ''
  adjustment: number;
  sku: string;
  quantity: number;
  unit: string;
}

export interface AdjustmentOrder {
  id: string;
  orderId: string;
  warehouse: string;
  requestedBy: string;
  date: Date;
  status: AdjustmentStatus;
  items: AdjustmentItem[];
  expanded: boolean;
}

interface StatusTab {
  label: string;
  value: string;
  count: number;
}
@Component({
  selector: 'app-adjustments-page',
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
  ],
  templateUrl: './adjustments-page.html',
  styleUrl: './adjustments-page.scss',
})
export class AdjustmentsPage implements OnInit {
  private router = inject(Router);

  searchQuery = '';
  searchSuggestions: string[] = [];
  activeTab = 'all';
  selectedSort = 'Date';
  selectedWarehouse = 'All Warehouses';
  pageSize = 10;
  currentPage = 0;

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

  allOrders: AdjustmentOrder[] = [
    {
      id: '1',
      orderId: 'ADJ-2025-4234',
      warehouse: 'Warehouse A',
      requestedBy: 'Asst. Admin A',
      date: new Date('2025-12-20'),
      status: 'forApproval',
      expanded: true,
      items: [
        {
          id: 'i1',
          productName: 'Oak Marine Plywood',
          variant: 'Oak, 4 x 8 ft, 1/4 8mm',
          type: '',
          adjustment: +3,
          sku: 'MP01-4X8-OAK-8MM',
          quantity: 10,
          unit: 'pcs',
        },
        {
          id: 'i2',
          productName: 'Oak Marine Plywood',
          variant: 'Oak, 4 x 8 ft, 1/4 8mm',
          type: 'Damaged',
          adjustment: -2,
          sku: 'MP01-4X8-OAK-8MM',
          quantity: 1,
          unit: 'pc',
        },
        {
          id: 'i3',
          productName: 'Oak Marine Plywood',
          variant: 'Oak, 4 x 8 ft, 1/4 8mm',
          type: 'Semi Damaged',
          adjustment: +2,
          sku: 'MP01-4X8-OAK-8MM',
          quantity: 4,
          unit: 'pcs',
        },
      ],
    },
    {
      id: '2',
      orderId: 'ADJ-2025-4234',
      warehouse: 'Warehouse A',
      requestedBy: 'Asst. Admin A',
      date: new Date('2025-12-20'),
      status: 'forApproval',
      expanded: false,
      items: [
        {
          id: 'i4',
          productName: 'Oak Marine Plywood',
          variant: 'Oak, 4 x 8 ft, 1/4 8mm',
          type: '',
          adjustment: +3,
          sku: 'MP01-4X8-OAK-8MM',
          quantity: 10,
          unit: 'pcs',
        },
        {
          id: 'i5',
          productName: 'Oak Marine Plywood',
          variant: 'Oak, 4 x 8 ft, 1/4 8mm',
          type: 'Damaged',
          adjustment: -2,
          sku: 'MP01-4X8-OAK-8MM',
          quantity: 1,
          unit: 'pc',
        },
        {
          id: 'i6',
          productName: 'Oak Marine Plywood',
          variant: 'Oak, 4 x 8 ft, 1/4 8mm',
          type: 'Semi Damaged',
          adjustment: +2,
          sku: 'MP01-4X8-OAK-8MM',
          quantity: 4,
          unit: 'pcs',
        },
      ],
    },
    {
      id: '3',
      orderId: 'ADJ-2025-4234',
      warehouse: 'Warehouse A',
      requestedBy: 'Asst. Admin A',
      date: new Date('2025-12-19'),
      status: 'cancelled',
      expanded: false,
      items: [
        {
          id: 'i7',
          productName: 'Oak Marine Plywood',
          variant: 'Oak, 4 x 8 ft, 1/4 8mm',
          type: '',
          adjustment: -1,
          sku: 'MP01-4X8-OAK-8MM',
          quantity: 5,
          unit: 'pcs',
        },
      ],
    },
    {
      id: '4',
      orderId: 'ADJ-2025-4234',
      warehouse: 'Warehouse A',
      requestedBy: 'Asst. Admin A',
      date: new Date('2025-12-18'),
      status: 'approved',
      expanded: false,
      items: [
        {
          id: 'i8',
          productName: 'Oak Marine Plywood',
          variant: 'Oak, 4 x 8 ft, 1/4 8mm',
          type: '',
          adjustment: +5,
          sku: 'MP01-4X8-OAK-8MM',
          quantity: 20,
          unit: 'pcs',
        },
      ],
    },
    {
      id: '5',
      orderId: 'ADJ-2025-4234',
      warehouse: 'Warehouse A',
      requestedBy: 'Asst. Admin A',
      date: new Date('2025-12-18'),
      status: 'approved',
      expanded: false,
      items: [
        {
          id: 'i9',
          productName: 'Oak Marine Plywood',
          variant: 'Oak, 4 x 8 ft, 1/4 8mm',
          type: '',
          adjustment: +2,
          sku: 'MP01-4X8-OAK-8MM',
          quantity: 8,
          unit: 'pcs',
        },
      ],
    },
  ];

  filteredOrders: AdjustmentOrder[] = [];
  paginatedOrders: AdjustmentOrder[] = [];
  tabs: StatusTab[] = [];

  ngOnInit(): void {
    this.applyFilters();
  }

  applyFilters(): void {
    const q = (typeof this.searchQuery === 'string' ? this.searchQuery : '').toLowerCase();
    let result = [...this.allOrders];

    if (q.trim()) {
      result = result.filter(
        (o) => o.orderId.toLowerCase().includes(q) || o.warehouse.toLowerCase().includes(q),
      );
    }

    if (this.selectedWarehouse !== 'All Warehouses') {
      result = result.filter((o) => o.warehouse === this.selectedWarehouse);
    }

    if (this.selectedSort === 'Date') {
      result.sort((a, b) => b.date.getTime() - a.date.getTime());
    } else if (this.selectedSort === 'Order ID') {
      result.sort((a, b) => a.orderId.localeCompare(b.orderId));
    } else if (this.selectedSort === 'Warehouse') {
      result.sort((a, b) => a.warehouse.localeCompare(b.warehouse));
    }

    const all = this.allOrders;
    this.tabs = [
      { label: 'All', value: 'all', count: all.length },
      {
        label: 'For Approval',
        value: 'forApproval',
        count: all.filter((o) => o.status === 'forApproval').length,
      },
      {
        label: 'Approved',
        value: 'approved',
        count: all.filter((o) => o.status === 'approved').length,
      },
      {
        label: 'Rejected',
        value: 'cancelled',
        count: all.filter((o) => o.status === 'cancelled').length,
      },
    ];

    if (this.activeTab !== 'all') {
      result = result.filter((o) => o.status === this.activeTab);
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
    this.allOrders.forEach((o) => {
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

  updatePagination(): void {
    const start = this.currentPage * this.pageSize;
    this.paginatedOrders = this.filteredOrders.slice(start, start + this.pageSize);
  }

  onPageChange(event: PaginatorState): void {
    this.currentPage = event.page ?? 0;
    this.pageSize = event.rows ?? 10;
    this.updatePagination();
  }

  onFilter(): void {
    console.log('Open filter');
  }
  onCreateNew(): void {
    this.router.navigate(['/adjustments/create']);
  }
  onReviewAndConfirm(order: AdjustmentOrder): void {
    this.router.navigate(['/adjustments/details'], { queryParams: { id: order.id } });
  }
  onViewDetails(order: AdjustmentOrder): void {
    this.router.navigate(['/adjustments/details'], { queryParams: { id: order.id } });
  }

  getDateLabel(order: AdjustmentOrder): string {
    const d = order.date.toLocaleDateString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
    });
    if (order.status === 'approved') return `Approved: ${d}`;
    if (order.status === 'cancelled') return `Rejected: ${d}`;
    return d;
  }

  getStatusLabel(status: AdjustmentStatus): string {
    switch (status) {
      case 'forApproval':
        return 'For Approval';
      case 'approved':
        return 'Approved';
      case 'cancelled':
        return 'Cancelled';
    }
  }

  getStatusClass(status: AdjustmentStatus): string {
    switch (status) {
      case 'forApproval':
        return 'chipForApproval';
      case 'approved':
        return 'chipApproved';
      case 'cancelled':
        return 'chipCancelled';
    }
  }

  getDotClass(status: AdjustmentStatus): string {
    switch (status) {
      case 'forApproval':
        return 'dotBlue';
      case 'approved':
        return 'dotGrey';
      case 'cancelled':
        return 'dotRed';
    }
  }

  getItemRowClass(adjustment: number): string {
    return adjustment >= 0 ? 'itemPositive' : 'itemNegative';
  }
}
