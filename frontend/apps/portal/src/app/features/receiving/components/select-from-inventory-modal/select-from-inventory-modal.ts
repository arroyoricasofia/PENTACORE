import { Title } from '@angular/platform-browser';
import { Component, EventEmitter, Input, Output, OnChanges, inject, ChangeDetectorRef, OnInit, SimpleChanges } from '@angular/core';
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
import { Inventory, InventoryReportTime, InventoryStatus, SupplyType } from '@pentacore/models';

export interface InventoryItem {
  id: string; // The variation ID for the receiving page
  productName: string;
  variant: string;
  sku: string;
  alertLevel: number;
  currentStock: number; // total (good + semiDamaged + damaged - reserved)
  stockGood: number;
  stockSemiDamaged: number;
  stockDamaged: number;
  orderAmount: number | null;
  status: InventoryStatus;
  unit: string;
  selected: boolean;
  variationId?: number;
  inventoryId: number;
  amount?: number;
  supply?: SupplyType;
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
export class SelectFromInventoryModal implements OnChanges , OnInit {
  private titleService = inject(Title);

  ngOnInit(): void {
    this.titleService.setTitle('Select From Inventory | Pentacore');
  }

  @Input() visible = false;
  @Input() warehouseId = '';
  @Input() isTransferOrder = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() itemsSelected = new EventEmitter<InventoryItem[]>();

  private inventoryApi = inject(InventoryApiService);
  private cdr = inject(ChangeDetectorRef);

  readonly InventoryStatus = InventoryStatus;

  searchSuggestions: string[] = [];

  onSearch(event: AutoCompleteCompleteEvent): void {
    const q = event.query.toLowerCase();
    const matches = new Set<string>();
    this.allItems.forEach(i => {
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
  selectedSupplyType = SupplyType.GOOD as string;
  allSelected = false;
  selectedCount = 0;
  loading = false;
  protected Math = Math;

  readonly statusTabs: StatusTab[] = [
    { label: 'All', value: 'all' },
    { label: 'Normal', value: InventoryStatus.IN_STOCK },
    { label: 'Needs Fulfillment', value: InventoryStatus.NEEDS_FULFILLMENT },
    { label: 'Out of Stock', value: InventoryStatus.OUT_OF_STOCK },
    { label: 'Low Stock', value: InventoryStatus.LOW_STOCK },
    { label: 'Critical', value: InventoryStatus.CRITICAL },
  ];

  readonly supplyTypeOptions: SupplyTypeOption[] = Object.entries(SupplyType).map(([key, value]) => ({
    label: key.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, l => l.toUpperCase()),
    value: value as string,
  }));

  allItems: InventoryItem[] = [];
  filteredItems: InventoryItem[] = [];

  ngOnChanges(changes: SimpleChanges): void {
    const visibilityChanged = changes['visible'] && changes['visible'].currentValue === true;
    const warehouseChanged = changes['warehouseId'] && this.visible;

    if (visibilityChanged || warehouseChanged) {
      if (visibilityChanged) {
        this.resetModal();
      }
      this.fetchInventory();
    }
  }

  fetchInventory(): void {
    const warehouseId = this.warehouseId;
    if (!warehouseId) {
      this.allItems = [];
      this.applyFilters();
      return;
    }

    const statusFilter = this.activeStatus !== 'all' ? [this.activeStatus as InventoryStatus] : undefined;

    this.loading = true;
    this.inventoryApi
      .getAll(warehouseId, {
        page: 1,
        page_size: 100,
        time: InventoryReportTime.CLOSING,
        status: statusFilter,
      })
      .subscribe({
        next: response => {
          this.allItems = response.data.map((inv: Inventory) => {
            /**
             * UI-only aggregation of backend-provided Inventory DTO fields.
             *
             * Backend limitation: The Inventory DTO exposes `good`, `semiDamaged`,
             * `damaged`, and `reserved` as individual numeric fields but does not
             * provide a pre-computed `available` or `total` field. This summation
             * is a pure display concern — no business logic is added beyond
             * aggregating backend-provided values.
             */
            const available = inv.good + inv.semiDamaged + inv.damaged - inv.reserved;

            /**
             * Maps backend InventoryStatus enum directly.
             * Based on requirements, the display must use the exact enum values.
             */
            const itemStatus: InventoryStatus = inv.status as InventoryStatus || InventoryStatus.IN_STOCK;

            return {
              id: inv.variationId.toString(),
              variationId: inv.variationId,
              inventoryId: inv.id,
              productName: inv.variation?.product?.name || 'Unknown Product',
              variant: inv.variation?.name || 'Unknown Variant',
              sku: inv.variation?.sku || 'N/A',
              alertLevel: inv.lowStockLevel,
              currentStock: available,
              stockGood: inv.good,
              stockSemiDamaged: inv.semiDamaged,
              stockDamaged: inv.damaged,
              orderAmount: available < 0 ? Math.abs(available) : null,
              status: itemStatus,
              unit: (inv.variation?.product as { unit?: string })?.unit || 'Units',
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
    this.applyFilters();
  }

  applyFilters(): void {
    const q = this.searchQuery.toLowerCase();

    this.filteredItems = this.allItems.filter(item =>
      !q ||
      item.productName.toLowerCase().includes(q) ||
      item.sku.toLowerCase().includes(q) ||
      item.variant.toLowerCase().includes(q)
    );

    this.updateSelectAll();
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
    const selectedSupply = this.isTransferOrder
      ? (this.selectedSupplyType as SupplyType)
      : SupplyType.GOOD;

    const selected = this.allItems.filter(i => i.selected).map(i => ({
      ...i,
      variationId: Number(i.id),
      amount: i.orderAmount || 0,
      supply: selectedSupply,
    }));
    this.itemsSelected.emit(selected);
    this.visibleChange.emit(false);
  }

  getDisplayStock(item: InventoryItem): number {
    switch (this.selectedSupplyType) {
      case SupplyType.GOOD: return item.stockGood;
      case SupplyType.SEMI_DAMAGED: return item.stockSemiDamaged;
      case SupplyType.DAMAGED: return item.stockDamaged;
      default: return item.currentStock;
    }
  }

  getRowClass(status: InventoryStatus): string {
    switch (status) {
      case InventoryStatus.NEEDS_FULFILLMENT:
        return 'rowNeedsFulfillment';
      case InventoryStatus.OUT_OF_STOCK:
        return 'rowOutOfStock';
      case InventoryStatus.CRITICAL:
        return 'rowCritical';
      case InventoryStatus.LOW_STOCK:
        return 'rowLow';
      default:
        return '';
    }
  }

  getStatusClass(status: InventoryStatus): string {
    switch (status) {
      case InventoryStatus.NEEDS_FULFILLMENT:
      case InventoryStatus.CRITICAL:
      case InventoryStatus.OUT_OF_STOCK:
        return 'statusCritical';
      case InventoryStatus.LOW_STOCK:
        return 'statusLow';
      default:
        return 'statusNormal';
    }
  }

  getStatusLabel(status: InventoryStatus): string {
    return status;
  }
}
