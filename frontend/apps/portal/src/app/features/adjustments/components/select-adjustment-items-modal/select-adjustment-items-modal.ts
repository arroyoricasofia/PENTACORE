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
import { SkeletonModule } from 'primeng/skeleton';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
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
    SkeletonModule,
    PaginatorModule,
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

  page = 1;
  pageSize = 10;
  totalRecords = 0;
  selectedItemsMap = new Map<string, AdjustmentInventoryItem>();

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
        page: this.page,
        page_size: this.pageSize,
        time: InventoryReportTime.CLOSING,
        status: statusFilter,
        query: this.searchQuery || undefined,
        include_all: false,
      })
      .subscribe({
        next: response => {
          this.allItems = response.data.map((inv: Inventory) => {
            const variation = inv.variation as (Variation & { product?: { unit?: string } | null }) | null;
            const itemId = inv.variationId.toString();
            return {
              id: itemId,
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
              selected: this.selectedItemsMap.has(itemId),
            };
          });
          this.totalRecords = response.meta.total;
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
    this.page = 1;
    this.totalRecords = 0;
    this.selectedItemsMap.clear();
  }

  applyFilters(): void {
    // With server-side pagination, filteredItems is simply allItems
    this.filteredItems = [...this.allItems];
    this.updateSelectAll();
  }

  onSearch(event: AutoCompleteCompleteEvent): void {
    this.searchQuery = event.query;
    this.page = 1;
    this.fetchInventory();
  }

  onSearchSelect(): void {
    this.page = 1;
    this.fetchInventory();
  }

  onSearchClear(): void {
    this.searchQuery = '';
    this.page = 1;
    this.fetchInventory();
  }

  setStatus(status: string): void {
    this.activeStatus = status;
    this.page = 1;
    this.fetchInventory();
  }

  onSelectAll(): void {
    this.filteredItems.forEach(item => {
      item.selected = this.allSelected;
      if (item.selected) {
        this.selectedItemsMap.set(item.id, item);
      } else {
        this.selectedItemsMap.delete(item.id);
      }
    });
    this.updateCount();
  }

  onItemSelect(): void {
    this.filteredItems.forEach(item => {
        if (item.selected) {
            this.selectedItemsMap.set(item.id, item);
        } else {
            this.selectedItemsMap.delete(item.id);
        }
    });
    this.updateCount();
    this.updateSelectAll();
  }

  onPageChange(event: PaginatorState): void {
    this.page = (event.page ?? 0) + 1;
    this.pageSize = event.rows ?? 10;
    this.fetchInventory();
  }

  updateCount(): void {
    this.selectedCount = this.selectedItemsMap.size;
  }

  updateSelectAll(): void {
    this.allSelected = this.filteredItems.length > 0 && this.filteredItems.every(i => i.selected);
  }

  onAddSelected(): void {
    const selected = Array.from(this.selectedItemsMap.values()).map(item => ({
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
