import { Component, EventEmitter, Input, Output, OnChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { CheckboxModule } from 'primeng/checkbox';
import { RadioButtonModule } from 'primeng/radiobutton';
import { InputTextModule } from 'primeng/inputtext';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { AutoCompleteCompleteEvent, AutoCompleteModule } from 'primeng/autocomplete';

export type ItemStatus = 'normal' | 'low' | 'critical';

export interface InventoryItem {
  id: string;
  productName: string;
  variant: string;
  sku: string;
  alertLevel: number;
  currentStock: number;
  orderAmount: number | null;
  status: ItemStatus;
  unit: string;
  selected: boolean;
}

interface StatusTab {
  label: string;
  value: string;
}

interface SupplyTypeOption {
  label: string;
  value: string;
}

@Component({
  selector: 'app-select-from-inventory-modal',
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    DialogModule,
    CheckboxModule,
    RadioButtonModule,
    InputTextModule,
    InputGroupModule,
    InputGroupAddonModule,
    AutoCompleteModule,
  ],
  templateUrl: './select-from-inventory-modal.html',
  styleUrl: './select-from-inventory-modal.scss',
})
export class SelectFromInventoryModal implements OnChanges {
  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() itemsSelected = new EventEmitter<InventoryItem[]>();

  searchSuggestions: string[] = [];

  onSearch(event: AutoCompleteCompleteEvent): void {
    const q = event.query.toLowerCase();
    const matches = new Set<string>();
    this.allItems.forEach((i) => {
      if (i.productName.toLowerCase().includes(q)) matches.add(i.productName);
      if (i.sku.toLowerCase().includes(q)) matches.add(i.sku);
      if (i.variant.toLowerCase().includes(q)) matches.add(i.variant);
    });
    this.searchSuggestions = Array.from(matches);
    this.searchQuery = event.query;
    this.applyFilters();
  }

  onSearchSelect(): void {
    this.applyFilters();
  }

  onSearchClear(): void {
    this.searchQuery = '';
    this.applyFilters();
  }

  searchQuery = '';
  activeStatus = 'all';
  selectedSupplyType = 'usable';
  allSelected = false;
  selectedCount = 0;

  statusTabs: StatusTab[] = [
    { label: 'All', value: 'all' },
    { label: 'Normal', value: 'normal' },
    { label: 'Low Stock', value: 'low' },
    { label: 'Critical', value: 'critical' },
  ];

  supplyTypeOptions: SupplyTypeOption[] = [
    { label: 'Usable', value: 'usable' },
    { label: 'Semi Damaged', value: 'semi-damaged' },
    { label: 'Damaged', value: 'damaged' },
  ];

  allItems: InventoryItem[] = [
    {
      id: '1',
      productName: 'Oak Marine Plywood',
      variant: '4 × 8 ft · Oak · 1/4 6mm',
      sku: 'MP01-4X8-OAK-6MM',
      alertLevel: 100,
      currentStock: 850,
      orderAmount: null,
      status: 'normal',
      unit: 'Pieces (pcs)',
      selected: false,
    },
    {
      id: '2',
      productName: 'Marino Marine Plywood',
      variant: '4 × 8 ft · Marino · 1/4 6mm',
      sku: 'MP01-4X8-MARINO-6MM',
      alertLevel: 30,
      currentStock: 8,
      orderAmount: 22,
      status: 'critical',
      unit: 'Pieces (pcs)',
      selected: false,
    },
    {
      id: '3',
      productName: 'Walnut Marine Plywood',
      variant: '4 × 8 ft · Walnut · 1/4 6mm',
      sku: 'MP01-4X8-WALNUT-6MM',
      alertLevel: 50,
      currentStock: 45,
      orderAmount: 5,
      status: 'low',
      unit: 'Pieces (pcs)',
      selected: false,
    },
    {
      id: '4',
      productName: 'Black Walnut Marine Plywood',
      variant: '4 × 8 ft · Black Walnut · 1/4 6mm',
      sku: 'MP01-4X8-BLACKWALNUT-6MM',
      alertLevel: 50,
      currentStock: 45,
      orderAmount: 2,
      status: 'low',
      unit: 'Pieces (pcs)',
      selected: false,
    },
  ];

  filteredItems: InventoryItem[] = [];

  ngOnChanges(): void {
    if (this.visible) {
      this.resetModal();
    }
  }

  resetModal(): void {
    this.searchQuery = '';
    this.activeStatus = 'all';
    this.selectedSupplyType = 'usable';
    this.allItems.forEach((i) => (i.selected = false));
    this.allSelected = false;
    this.selectedCount = 0;
    this.applyFilters();
  }

  applyFilters(): void {
    const q = this.searchQuery.toLowerCase();

    this.filteredItems = this.allItems.filter((item) => {
      const matchesSearch =
        !q ||
        item.productName.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.variant.toLowerCase().includes(q);

      const matchesStatus = this.activeStatus === 'all' || item.status === this.activeStatus;

      return matchesSearch && matchesStatus;
    });

    this.updateSelectAll();
  }

  setStatus(status: string): void {
    this.activeStatus = status;
    this.applyFilters();
  }

  onSelectAll(): void {
    this.filteredItems.forEach((item) => (item.selected = this.allSelected));
    this.updateCount();
  }

  onItemSelect(): void {
    this.updateCount();
    this.updateSelectAll();
  }

  updateCount(): void {
    this.selectedCount = this.allItems.filter((i) => i.selected).length;
  }

  updateSelectAll(): void {
    this.allSelected = this.filteredItems.length > 0 && this.filteredItems.every((i) => i.selected);
  }

  onAddSelected(): void {
    const selected = this.allItems.filter((i) => i.selected);
    this.itemsSelected.emit(selected);
    this.visibleChange.emit(false);
  }

  getRowClass(status: ItemStatus): string {
    switch (status) {
      case 'critical':
        return 'rowCritical';
      case 'low':
        return 'rowLow';
      default:
        return '';
    }
  }

  getStatusClass(status: ItemStatus): string {
    switch (status) {
      case 'critical':
        return 'statusCritical';
      case 'low':
        return 'statusLow';
      default:
        return 'statusNormal';
    }
  }

  getStatusLabel(status: ItemStatus): string {
    switch (status) {
      case 'critical':
        return 'Critical';
      case 'low':
        return 'Low Stock';
      default:
        return 'Normal';
    }
  }
}
