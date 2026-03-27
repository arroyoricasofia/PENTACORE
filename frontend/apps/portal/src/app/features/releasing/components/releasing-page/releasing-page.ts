import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { AutoCompleteCompleteEvent, AutoCompleteModule } from 'primeng/autocomplete';

export interface ReleasingOrder {
  id: string;
  customerName: string;
  company: string;
  orderId: string;
  orderDate: Date;
  fulfillment: 'Delivery' | 'Pick up';
  warehouse: string;
  preparedBy?: string;
  releasedBy?: string;
  assignedTo?: string;
  completedDate?: Date;
  queueNumber?: number;
  status: 'processing' | 'queue' | 'forRelease' | 'completed';
}

interface Warehouse {
  name: string;
}
@Component({
  selector: 'app-releasing-page',
  imports: [
    CommonModule,
    DatePipe,
    FormsModule,
    ButtonModule,
    InputGroupModule,
    InputGroupAddonModule,
    InputTextModule,
    SelectModule,
    AutoCompleteModule,
  ],

  templateUrl: './releasing-page.html',
  styleUrl: './releasing-page.scss',
})
export class ReleasingPage implements OnInit {
  private titleService = inject(Title);

  private router = inject(Router);

  searchQuery = '';
  searchSuggestions: string[] = [];

  onSearch(event: AutoCompleteCompleteEvent): void {
    const q = event.query.toLowerCase();
    const matches = new Set<string>();

    this.allOrders.forEach(o => {
      if (o.customerName.toLowerCase().includes(q)) matches.add(o.customerName);
      if (o.orderId.toLowerCase().includes(q)) matches.add(o.orderId);
      if (o.company.toLowerCase().includes(q)) matches.add(o.company);
    });

    this.searchSuggestions = Array.from(matches);
    this.searchQuery = event.query;
    this.applyFilters();
  }

  onSearchClear(): void {
    this.searchQuery = '';
    this.applyFilters();
  }
  activeTab: 'all' | 'queue' | 'forRelease' | 'history' = 'all';

  warehouseOptions: Warehouse[] = [
    { name: 'Warehouse A' },
    { name: 'Warehouse B' },
    { name: 'Warehouse C' },
  ];
  selectedWarehouse: Warehouse = { name: 'Warehouse A' };

  allOrders: ReleasingOrder[] = [
    {
      id: '1',
      customerName: 'JUAN DELA CRUZ',
      company: 'PENTACORE',
      orderId: 'ORD-2026-001',
      orderDate: new Date('2026-01-03'),
      fulfillment: 'Pick up',
      warehouse: 'Mandaluyong',
      preparedBy: '',
      status: 'processing',
    },
    {
      id: '2',
      customerName: 'JUAN DELA CRUZ',
      company: 'PENTACORE',
      orderId: 'ORD-2026-001',
      orderDate: new Date('2026-01-03'),
      fulfillment: 'Delivery',
      warehouse: 'Mandaluyong',
      assignedTo: 'John Smith',
      queueNumber: 1,
      status: 'queue',
    },
    {
      id: '3',
      customerName: 'JUAN DELA CRUZ',
      company: 'PENTACORE',
      orderId: 'ORD-2026-001',
      orderDate: new Date('2026-01-03'),
      fulfillment: 'Pick up',
      warehouse: 'Mandaluyong',
      assignedTo: undefined,
      queueNumber: 1,
      status: 'queue',
    },
    {
      id: '4',
      customerName: 'JUAN DELA CRUZ',
      company: 'PENTACORE',
      orderId: 'ORD-2026-001',
      orderDate: new Date('2026-01-03'),
      fulfillment: 'Delivery',
      warehouse: '',
      preparedBy: '',
      status: 'forRelease',
    },
    {
      id: '5',
      customerName: 'JUAN DELA CRUZ',
      company: 'PENTACORE',
      orderId: 'ORD-2026-001',
      orderDate: new Date('2026-01-03'),
      completedDate: new Date('2026-01-18'),
      fulfillment: 'Delivery',
      warehouse: 'Mandaluyong',
      releasedBy: '',
      status: 'completed',
    },
  ];

  processingOrders: ReleasingOrder[] = [];
  queueOrders: ReleasingOrder[] = [];
  forReleaseOrders: ReleasingOrder[] = [];
  completedOrders: ReleasingOrder[] = [];

  ngOnInit(): void {
    this.titleService.setTitle('Releasing | Pentacore');
    this.applyFilters();
  }

  applyFilters(): void {
    const q = (typeof this.searchQuery === 'string' ? this.searchQuery : '').toLowerCase();
    let filtered = [...this.allOrders];

    if (q.trim()) {
      filtered = filtered.filter(
        o =>
          o.customerName.toLowerCase().includes(q) ||
          o.orderId.toLowerCase().includes(q) ||
          o.company.toLowerCase().includes(q)
      );
    }

    this.processingOrders = filtered.filter(o => o.status === 'processing');
    this.queueOrders = filtered.filter(o => o.status === 'queue');
    this.forReleaseOrders = filtered.filter(o => o.status === 'forRelease');
    this.completedOrders = filtered.filter(o => o.status === 'completed');
  }

  setTab(tab: 'all' | 'queue' | 'forRelease' | 'history'): void {
    this.activeTab = tab;
  }

  onProcessRelease(order: ReleasingOrder): void {
    console.log('Process release:', order.id);
    this.router.navigate(['/releasing/details'], { queryParams: { id: order.id } });
  }

  onSetForProcessing(order: ReleasingOrder): void {
    const found = this.allOrders.find(o => o.id === order.id);
    if (found) {
      found.status = 'processing';
      found.queueNumber = undefined;
      this.applyFilters();
    }
  }

  onAddToReleaseQueue(order: ReleasingOrder): void {
    const found = this.allOrders.find(o => o.id === order.id);
    if (found) {
      found.status = 'queue';
      found.queueNumber = this.queueOrders.length + 1;
      this.applyFilters();
    }
  }

  onViewDetails(order: ReleasingOrder): void {
    this.router.navigate(['/releasing/details'], { queryParams: { id: order.id, mode: 'view' } });
  }
}
