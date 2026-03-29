import { Component, EventEmitter, Input, Output, OnChanges, inject, ChangeDetectorRef } from '@angular/core';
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
import { InventoryApiService } from '../../../inventory/services/inventory-api';
import { Inventory, InventoryReportTime, InventoryStatus, SupplyType, Variation } from '@pentacore/models';

export interface AdjustmentInventoryItem {
  id: string; // The variation ID
  productName: string;
  variant: string;
  sku: string;
  currentStock: number;
  stockGood: number;
  stockSemiDamaged: number;
  stockDamaged: number;
  status: InventoryStatus;
  selected: boolean;
  variationId: number;
  unit: string;
  supply?: SupplyType;
}

interface StatusTab {
  label: string;
  value: string;
}

@Component({
  selector: 'app-select-adjustment-items-modal',
  standalone: true,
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
  templateUrl: './select-adjustment-items-modal.html',
  styleUrl: './select-adjustment-items-modal.scss',
})
export class SelectAdjustmentItemsModal implements OnChanges {
  @Input() visible = false;
  @Input() warehouseId = '';
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() itemsSelected = new EventEmitter<AdjustmentInventoryItem[]>();

  private inventoryApi = inject(InventoryApiService);
  private cdr = inject(ChangeDetectorRef);

  searchQuery = '';
  activeStatus = 'all';
  selectedSupplyType = SupplyType.GOOD as string;
  loading = false;
  allSelected = false;
  selectedCount = 0;

  readonly statusTabs: StatusTab[] = [
    { label: 'All', value: 'all' },
    { label: 'Normal', value: InventoryStatus.IN_STOCK },
    { label: 'Low Stock', value: InventoryStatus.LOW_STOCK },
    { label: 'Critical', value: InventoryStatus.CRITICAL },
  ];

  readonly supplyTypeOptions = [
    { label: 'Usable', value: SupplyType.GOOD },
    { label: 'Semi-Damaged', value: SupplyType.SEMI_DAMAGED },
    { label: 'Damaged', value: SupplyType.DAMAGED },
  ];

  allItems: AdjustmentInventoryItem[] = [];
  filteredItems: AdjustmentInventoryItem[] = [];
  searchSuggestions: string[] = [];

  ngOnChanges(): void {
    if (this.visible) {
      this.resetModal();
      this.fetchInventory();
    }
  }

  fetchInventory(): void {
    if (!this.warehouseId) {
      this.allItems = [];
      this.applyFilters();
      return;
    }

    const statusFilter = this.activeStatus !== 'all' ? [this.activeStatus as InventoryStatus] : undefined;

    this.loading = true;
    this.inventoryApi
      .getAll(this.warehouseId, {
        page: 1,
        page_size: 100,
        time: InventoryReportTime.CLOSING,
        status: statusFilter,
      })
      .subscribe({
        next: response => {
          this.allItems = response.data.map((inv: Inventory) => {
            const variation = inv.variation as (Variation & { product?: { unit?: string } | null }) | null;
            return {
              id: inv.variationId.toString(),
              variationId: inv.variationId,
              productName: inv.variation?.product?.name || 'Unknown Product',
              variant: inv.variation?.name || 'N/A',
              sku: inv.variation?.sku || 'N/A',
              currentStock: inv.good + inv.semiDamaged + inv.damaged - inv.reserved,
              stockGood: inv.good,
              stockSemiDamaged: inv.semiDamaged,
              stockDamaged: inv.damaged,
              status: (inv.status as InventoryStatus) || InventoryStatus.IN_STOCK,
              unit: variation?.product?.unit || 'Units',
              selected: false,
            };
          });
          this.applyFilters();
          this.updateCount();
          this.loading = false;
          this.cdr.detectChanges();
        },
        error: () => {
          this.loading = false;
          this.cdr.detectChanges();
        }
      });
  }

  resetModal(): void {
    this.searchQuery = '';
    this.activeStatus = 'all';
    this.selectedSupplyType = SupplyType.GOOD as string;
    this.allItems.forEach(i => (i.selected = false));
    this.allSelected = false;
    this.selectedCount = 0;
  }

  applyFilters(): void {
    const q = this.searchQuery.toLowerCase();
    this.filteredItems = this.allItems.filter(item => {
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

  onSearch(event: AutoCompleteCompleteEvent): void {
    const q = event.query.toLowerCase();
    const matches = new Set<string>();
    this.allItems.forEach(i => {
      if (i.productName.toLowerCase().includes(q)) matches.add(i.productName);
      if (i.sku.toLowerCase().includes(q)) matches.add(i.sku);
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

  setStatus(status: string): void {
    this.activeStatus = status;
    this.fetchInventory();
  }

  onSelectAll(): void {
    this.filteredItems.forEach(item => (item.selected = this.allSelected));
    this.updateCount();
  }

  onItemSelect(): void {
    this.updateCount();
    this.updateSelectAll();
  }

  updateCount(): void {
    this.selectedCount = this.allItems.filter(i => i.selected).length;
  }

  updateSelectAll(): void {
    this.allSelected = this.filteredItems.length > 0 && this.filteredItems.every(i => i.selected);
  }

  onAddSelected(): void {
    const selected = this.allItems.filter(i => i.selected).map(item => ({
      ...item,
      supply: this.selectedSupplyType as SupplyType
    }));
    this.itemsSelected.emit(selected);
    this.visibleChange.emit(false);
  }

  getDisplayStock(item: AdjustmentInventoryItem): number {
    switch (this.selectedSupplyType) {
      case SupplyType.GOOD: return item.stockGood;
      case SupplyType.SEMI_DAMAGED: return item.stockSemiDamaged;
      case SupplyType.DAMAGED: return item.stockDamaged;
      default: return item.currentStock;
    }
  }

  onClose(): void {
    this.visibleChange.emit(false);
  }

  getStatusClass(status: InventoryStatus): string {
    switch (status) {
      case InventoryStatus.CRITICAL:
      case InventoryStatus.OUT_OF_STOCK:
        return 'statusCritical';
      case InventoryStatus.LOW_STOCK:
        return 'statusLow';
      default:
        return 'statusNormal';
    }
  }
}
