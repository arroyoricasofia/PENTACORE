import { Title } from '@angular/platform-browser';
import { Component, EventEmitter, Input, Output, OnChanges, inject, OnInit, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { CheckboxModule } from 'primeng/checkbox';
import { RadioButtonModule } from 'primeng/radiobutton';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { AutoCompleteModule, AutoCompleteCompleteEvent } from 'primeng/autocomplete';

import { InventoryApiService } from '../../../inventory/services/inventory-api';
import { Inventory, InventoryReportTime, InventoryStatus, SupplyType } from '@pentacore/models';
import { finalize } from 'rxjs';

export interface SupplyItem {
  id: string;
  productName: string;
  variant: string;
  sku: string;
  currentStock: number; // total (good + semiDamaged + damaged - reserved)
  stockGood: number;
  stockSemiDamaged: number;
  stockDamaged: number;
  orderAmount: number | null;
  status: InventoryStatus;
  unit: string;
  selected: boolean;
  variationId?: number;
  amount?: number;
  supply?: SupplyType;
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
export class SelectFromNeededModal implements OnChanges , OnInit {
  private titleService = inject(Title);

  ngOnInit(): void {
    this.titleService.setTitle('Select From Needed Supplies | Pentacore');
  }

  @Input() visible = false;
  @Input() warehouseId = '';
  @Input() isTransferOrder = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() itemsSelected = new EventEmitter<SupplyItem[]>();

  private inventoryApi = inject(InventoryApiService);

  /**
   * Expose InventoryStatus enum to the template so HTML can reference
   * enum constants (e.g. `InventoryStatus.LOW_STOCK`) instead of string literals.
   */
  readonly InventoryStatus = InventoryStatus;

  searchQuery = '';
  searchSuggestions: string[] = [];
  activeStatus = 'all';
  selectedSupplyType = SupplyType.GOOD as string;
  allSelected = false;
  selectedCount = 0;
  loading = false;
  protected Math = Math;
  private readonly neededStatuses = new Set<InventoryStatus>([
    InventoryStatus.NEEDS_FULFILLMENT,
    InventoryStatus.OUT_OF_STOCK,
    InventoryStatus.LOW_STOCK,
    InventoryStatus.CRITICAL,
  ]);

  get statusTabs() {
    return [
      { label: 'All', value: 'all' },
      { label: 'Needs Fulfillment', value: InventoryStatus.NEEDS_FULFILLMENT },
      { label: 'Out of Stock', value: InventoryStatus.OUT_OF_STOCK },
      { label: 'Low Stock', value: InventoryStatus.LOW_STOCK },
      { label: 'Critical', value: InventoryStatus.CRITICAL },
    ];
  }

  get supplyTypeOptions() {
    return Object.entries(SupplyType).map(([key, value]) => ({
      label: key.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, l => l.toUpperCase()),
      value: value as string,
    }));
  }

  allItems: SupplyItem[] = [];
  filteredItems: SupplyItem[] = [];

  ngOnChanges(changes: SimpleChanges): void {
    const visibilityChanged = changes['visible'] && changes['visible'].currentValue === true;
    const warehouseChanged = changes['warehouseId'] && this.visible;

    if (visibilityChanged || warehouseChanged) {
      if (visibilityChanged) {
        this.resetModal();
      }
      this.fetchNeededItems();
    }
  }

  fetchNeededItems(): void {
    const warehouseId = this.warehouseId;
    if (!warehouseId) {
      this.allItems = [];
      this.applyFilters();
      return;
    }

    this.loading = true;
    this.inventoryApi
      .getAll(warehouseId, {
        page: 1,
        page_size: 100,
        time: InventoryReportTime.CLOSING,
      })
      .pipe(finalize(() => (this.loading = false)))
      .subscribe(response => {
        this.allItems = response.data
          .map((inv: Inventory) => {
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
          const itemStatus: InventoryStatus = inv.status as InventoryStatus || InventoryStatus.LOW_STOCK;

            return {
              id: inv.variationId.toString(),
              productName: inv.variation?.product?.name || 'Unknown Product',
              variant: inv.variation?.name || 'Unknown Variant',
              sku: inv.variation?.sku || 'N/A',
              currentStock: available,
              stockGood: inv.good,
              stockSemiDamaged: inv.semiDamaged,
              stockDamaged: inv.damaged,
              orderAmount: available < 0 ? Math.abs(available) : null,
              status: itemStatus,
              unit: (inv.variation?.product as { unit?: string })?.unit || 'Units',
              selected: false,
            };
          })
          .filter((item) => this.neededStatuses.has(item.status));

        this.applyFilters();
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
    const q = (typeof this.searchQuery === 'string' ? this.searchQuery : '').toLowerCase();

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

  setStatus(status: string): void {
    this.activeStatus = status;
    this.applyFilters();
  }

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
      amount: i.currentStock < 0 ? Math.abs(i.currentStock) : 0,
      supply: selectedSupply,
    }));
    this.itemsSelected.emit(selected);
    this.visibleChange.emit(false);
  }

  getDisplayStock(item: SupplyItem): number {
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
