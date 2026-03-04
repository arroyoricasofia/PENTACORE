import { Component, EventEmitter, Input, Output, OnChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { CheckboxModule } from 'primeng/checkbox';
import { RadioButtonModule } from 'primeng/radiobutton';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { AutoCompleteModule, AutoCompleteCompleteEvent } from 'primeng/autocomplete';

export type SupplyItemStatus = 'normal' | 'low' | 'critical';

export interface SupplyItem {
  id: string;
  productName: string;
  variant: string;
  sku: string;
  currentStock: number;
  status: SupplyItemStatus;
  unit: string;
  selected: boolean;
}
@Component({
  selector: 'app-select-from-needed-modal',
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    DialogModule,
    CheckboxModule,
    RadioButtonModule,
    InputGroupModule,
    InputGroupAddonModule,
    AutoCompleteModule,
  ],
  templateUrl: './select-from-needed-modal.html',
  styleUrl: './select-from-needed-modal.scss',
})
export class SelectFromNeededModal implements OnChanges {
  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() itemsSelected = new EventEmitter<SupplyItem[]>();

  searchQuery = '';
  searchSuggestions: string[] = [];
  activeStatus = 'all';
  selectedSupplyType = 'usable';
  allSelected = false;
  selectedCount = 0;

  statusTabs = [
    { label: 'All', value: 'all' },
    { label: 'Normal', value: 'normal' },
    { label: 'Low Stock', value: 'low' },
    { label: 'Critical', value: 'critical' },
  ];

  supplyTypeOptions = [
    { label: 'Usable', value: 'usable' },
    { label: 'Semi Damaged', value: 'semi-damaged' },
    { label: 'Damaged', value: 'damaged' },
  ];

  allItems: SupplyItem[] = [
    {
      id: '1',
      productName: 'Oak Marine Plywood',
      variant: '4 × 8 ft · Oak · 1/4 6mm',
      sku: 'MP01-4X8-OAK-6MM',
      currentStock: 8,
      status: 'critical',
      unit: 'Pieces (pcs)',
      selected: false,
    },
    {
      id: '2',
      productName: 'Oak Marine Plywood',
      variant: '4 × 8 ft · Oak · 1/4 6mm',
      sku: 'MP01-4X8-OAK-6MM',
      currentStock: 8,
      status: 'critical',
      unit: 'Pieces (pcs)',
      selected: false,
    },
    {
      id: '3',
      productName: 'Oak Marine Plywood',
      variant: '4 × 8 ft · Oak · 1/4 6mm',
      sku: 'MP01-4X8-OAK-6MM',
      currentStock: 45,
      status: 'low',
      unit: 'Pieces (pcs)',
      selected: false,
    },
    {
      id: '4',
      productName: 'Oak Marine Plywood',
      variant: '4 × 8 ft · Oak · 1/4 6mm',
      sku: 'MP01-4X8-OAK-6MM',
      currentStock: 45,
      status: 'low',
      unit: 'Pieces (pcs)',
      selected: false,
    },
  ];

  filteredItems: SupplyItem[] = [];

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
    const q = (typeof this.searchQuery === 'string' ? this.searchQuery : '').toLowerCase();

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

  getRowClass(status: SupplyItemStatus): string {
    switch (status) {
      case 'critical':
        return 'rowCritical';
      case 'low':
        return 'rowLow';
      default:
        return '';
    }
  }
}
