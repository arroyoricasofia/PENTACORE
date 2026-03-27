import { Title } from '@angular/platform-browser';
import { Component, EventEmitter, Input, Output, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { SelectModule } from 'primeng/select';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';

export interface SelectedItem {
  description: string;
  qty: number;
  unitPrice: number;
  stockType: string;
  total: number;
}

@Component({
  selector: 'app-select-items',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    ButtonModule,
    InputTextModule,
    InputGroupModule,
    InputGroupAddonModule,
    SelectModule,
    ToastModule,
  ],
  providers: [MessageService],
  templateUrl: './select-items.html',
  styleUrl: './select-items.scss',
})
export class SelectItems implements OnInit {
  private titleService = inject(Title);

  ngOnInit(): void {
    this.titleService.setTitle('Select Items | Pentacore');
  }

  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() itemAdded = new EventEmitter<SelectedItem>();

  private messageService = inject(MessageService);

  product = {
    name: 'Oak Marine Plywood',
    description: '4 x 8 ft - Oak - 1/4 6mm',
    sku: 'MP01-4X8-OAK-6MM',
    basePrice: 1950.0,
  };

  searchQuery = '';
  selectedWarehouse = '';
  warehouseOptions = ['All Warehouses', 'Warehouse A', 'Warehouse B', 'Warehouse C'];

  selectedStockType: 'usable' | 'semi-damaged' | 'damaged' | null = null;
  quantity: number | null = null;
  price: number | null = null;
  total = 0;

  selectStock(type: 'usable' | 'semi-damaged' | 'damaged') {
    this.selectedStockType = type;
    this.price = type === 'usable' ? this.product.basePrice : null;
    this.calculateTotal();
  }

  calculateTotal() {
    this.total = (this.quantity ?? 0) * (this.price ?? 0);
  }

  addToQuotation() {
    if (!this.selectedStockType) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Stock Type Required',
        detail: 'Please select a stock type.',
        life: 3000,
      });
      return;
    }
    if (!this.quantity || !this.price) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Missing Fields',
        detail: 'Please enter quantity and price.',
        life: 3000,
      });
      return;
    }

    this.itemAdded.emit({
      description: `${this.product.name} (${this.selectedStockType})`,
      qty: this.quantity,
      unitPrice: this.price,
      stockType: this.selectedStockType,
      total: this.total,
    });

    this.visible = false;
    this.visibleChange.emit(false);
    this.reset();
  }

  reset() {
    this.selectedStockType = null;
    this.quantity = null;
    this.price = null;
    this.total = 0;
    this.searchQuery = '';
  }
}
