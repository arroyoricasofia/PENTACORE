import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { AddedAttachment } from '../add-attachments-modal/add-attachments-modal';

export interface SelectableOrder {
  id: string;
  type: 'Purchase Order' | 'Transfer Order' | 'Release Form';
  date: string;
  warehouse: string;
  status?: string;
}

type TabValue = 'all' | 'purchase' | 'transfer' | 'release';

@Component({
  selector: 'app-select-orders-modal',
  imports: [CommonModule, FormsModule, DialogModule, ButtonModule, InputTextModule],
  templateUrl: './select-orders-modal.html',
  styleUrl: './select-orders-modal.scss',
})
export class SelectOrdersModal implements OnInit {
  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() ordersSelected = new EventEmitter<AddedAttachment[]>();

  searchQuery = '';
  activeTab: TabValue = 'all';
  selectedOrders: SelectableOrder[] = [];

  tabs = [
    { label: 'All Orders', value: 'all' as TabValue },
    { label: 'Purchase Orders', value: 'purchase' as TabValue },
    { label: 'Transfer Orders', value: 'transfer' as TabValue },
    { label: 'Release Forms', value: 'release' as TabValue },
  ];

  allOrders: SelectableOrder[] = [
    {
      id: 'PO-2025-123',
      type: 'Purchase Order',
      date: 'December 1, 2025',
      warehouse: 'Warehouse A',
      status: 'For Arrival',
    },
    {
      id: 'PO-2025-124',
      type: 'Purchase Order',
      date: 'December 1, 2025',
      warehouse: 'Warehouse A',
      status: 'Completed',
    },
    {
      id: 'PO-2025-125',
      type: 'Purchase Order',
      date: 'December 1, 2025',
      warehouse: 'Warehouse A',
      status: 'Cancelled',
    },
    {
      id: 'TO-2025-123',
      type: 'Transfer Order',
      date: 'December 1, 2025',
      warehouse: 'Warehouse B',
    },
    {
      id: 'TO-2025-125',
      type: 'Transfer Order',
      date: 'December 1, 2025',
      warehouse: 'Warehouse B',
      status: 'Completed',
    },
    {
      id: 'TO-2025-126',
      type: 'Transfer Order',
      date: 'December 1, 2025',
      warehouse: 'Warehouse B',
      status: 'Completed',
    },
    {
      id: 'TO-2025-127',
      type: 'Transfer Order',
      date: 'December 1, 2025',
      warehouse: 'Warehouse B',
      status: 'Completed',
    },
    {
      id: 'ORDER #1234',
      type: 'Release Form',
      date: 'December 1, 2025',
      warehouse: 'Warehouse B',
      status: 'For Release',
    },
    {
      id: 'ORDER #1235',
      type: 'Release Form',
      date: 'December 1, 2025',
      warehouse: 'Warehouse B',
      status: 'Partially Released',
    },
    {
      id: 'ORDER #1236',
      type: 'Release Form',
      date: 'December 1, 2025',
      warehouse: 'Warehouse B',
      status: 'Awaiting Stocks',
    },
  ];

  filteredOrders: SelectableOrder[] = [];

  ngOnInit(): void {
    this.applyFilters();
  }

  setTab(tab: TabValue): void {
    this.activeTab = tab;
    this.applyFilters();
  }

  applyFilters(): void {
    const q = this.searchQuery.toLowerCase();
    let result = [...this.allOrders];

    if (this.activeTab === 'purchase') {
      result = result.filter(o => o.type === 'Purchase Order');
    } else if (this.activeTab === 'transfer') {
      result = result.filter(o => o.type === 'Transfer Order');
    } else if (this.activeTab === 'release') {
      result = result.filter(o => o.type === 'Release Form');
    }

    if (q.trim()) {
      result = result.filter(o => o.id.toLowerCase().includes(q));
    }

    this.filteredOrders = result;
  }

  isSelected(id: string): boolean {
    return this.selectedOrders.some(o => o.id === id);
  }

  toggleOrder(order: SelectableOrder): void {
    if (this.isSelected(order.id)) {
      this.selectedOrders = this.selectedOrders.filter(o => o.id !== order.id);
    } else {
      this.selectedOrders = [...this.selectedOrders, order];
    }
  }

  getStatusClass(status: string): string {
    switch (status) {
      case 'For Arrival':
      case 'For Release':
        return 'chipGreen';
      case 'Completed':
        return 'chipGrey';
      case 'Cancelled':
        return 'chipRed';
      case 'Partially Released':
        return 'chipYellow';
      case 'Awaiting Stocks':
        return 'chipPurple';
      default:
        return 'chipGrey';
    }
  }

  getDotClass(status: string): string {
    switch (status) {
      case 'For Arrival':
      case 'For Release':
        return 'dotGreen';
      case 'Completed':
        return 'dotGrey';
      case 'Cancelled':
        return 'dotRed';
      case 'Partially Released':
        return 'dotYellow';
      case 'Awaiting Stocks':
        return 'dotPurple';
      default:
        return 'dotGrey';
    }
  }

  onAttach(): void {
    const attachments: AddedAttachment[] = this.selectedOrders.map(o => ({
      name: o.id,
      meta: 'Order ID:',
      type: 'order',
      orderId: o.id,
    }));
    this.ordersSelected.emit(attachments);
    this.close();
  }

  onCancel(): void {
    this.close();
  }

  close(): void {
    this.searchQuery = '';
    this.activeTab = 'all';
    this.selectedOrders = [];
    this.applyFilters();
    this.visibleChange.emit(false);
  }
}
