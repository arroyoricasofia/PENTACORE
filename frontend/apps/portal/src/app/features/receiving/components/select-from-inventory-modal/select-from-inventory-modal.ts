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
import { Inventory, InventoryReportTime, InventoryStatus, ProductType, SupplyType } from '@pentacore/models';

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
  productType: ProductType | null;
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
  /** Set true on purchase order forms so all catalog items appear regardless of warehouse stock status. */
  @Input() isPurchaseOrder = false;
  @Input() sourceWarehouseId?: string; // For transfer orders: warehouse to pull inventory FROM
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
  isLoadingMore = false;
  hasMore = false;
  private currentPage = 1;
  private lastPage = 1;
  private readonly pageSize = 50;
  private fetchVersion = 0;
  protected Math = Math;
  private readonly fastMovingPriorityStatuses = new Set<InventoryStatus>([
    InventoryStatus.CRITICAL,
    InventoryStatus.LOW_STOCK,
    InventoryStatus.OUT_OF_STOCK,
    InventoryStatus.NEEDS_FULFILLMENT,
  ]);

  readonly statusTabs: StatusTab[] = [
    { label: 'All', value: 'all' },
    { label: 'Normal', value: InventoryStatus.IN_STOCK },
    { label: 'Slow Moving', value: InventoryStatus.SLOW_MOVING },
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
  /** True when in transfer-order mode but no source warehouse has been selected yet. */
  noSourceSelected = false;
  private currentWarehouseId = ''; // Track which warehouse is currently being loaded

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
    // For transfer orders, use sourceWarehouseId; otherwise use warehouseId
    const warehouseIdToUse = this.isTransferOrder && this.sourceWarehouseId
      ? this.sourceWarehouseId
      : this.warehouseId;

    // Transfer order with no source selected yet — show guidance, not a silent empty list
    if (this.isTransferOrder && !this.sourceWarehouseId) {
      this.noSourceSelected = true;
      this.allItems = [];
      this.hasMore = false;
      this.currentPage = 1;
      this.lastPage = 1;
      this.applyFilters();
      return;
    }
    this.noSourceSelected = false;

    const fetchVersion = ++this.fetchVersion;
    if (!warehouseIdToUse) {
      this.allItems = [];
      this.hasMore = false;
      this.currentPage = 1;
      this.lastPage = 1;
      this.applyFilters();
      return;
    }

    this.currentWarehouseId = warehouseIdToUse; // Track current warehouse
    this.loading = true;
    this.currentPage = 1;
    this.lastPage = 1;
    this.hasMore = false;
    this.loadPage(1, fetchVersion, true);
  }

  onTableScroll(event: Event): void {
    if (!this.hasMore || this.loading || this.isLoadingMore) {
      return;
    }

    const element = event.target as HTMLElement;
    const threshold = 64;
    const reachedBottom = element.scrollTop + element.clientHeight >= element.scrollHeight - threshold;
    if (reachedBottom) {
      this.loadNextPage();
    }
  }

  loadNextPage(): void {
    if (!this.hasMore || this.loading || this.isLoadingMore) {
      return;
    }
    this.loadPage(this.currentPage + 1, this.fetchVersion, false);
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

    this.filteredItems = this.sortByStatusPriority(this.allItems.filter(item =>
      (this.activeStatus === 'all' || item.status === this.activeStatus) &&
      (
        !q ||
        item.productName.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.variant.toLowerCase().includes(q)
      )
    ));

    this.updateSelectAll();
  }

  setStatus(status: string): void {
    this.activeStatus = status;
    this.applyFilters();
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
    switch (status) {
      case InventoryStatus.NEEDS_FULFILLMENT:
        return 'Needs Fulfillment';
      case InventoryStatus.OUT_OF_STOCK:
        return 'Out of Stock';
      case InventoryStatus.LOW_STOCK:
        return 'Low Stock';
      case InventoryStatus.SLOW_MOVING:
        return 'Slow Moving';
      case InventoryStatus.UNAVAILABLE:
        return 'Unavailable';
      case InventoryStatus.IN_STOCK:
        return 'Normal';
      case InventoryStatus.CRITICAL:
      default:
        return 'Critical';
    }
  }

  private getEffectiveStatus(
    status: InventoryStatus,
    productType: ProductType | null,
  ): InventoryStatus {
    if (productType !== ProductType.SLOW) {
      return status;
    }

    if (status === InventoryStatus.NEEDS_FULFILLMENT) {
      return status;
    }

    // Treat all other slow-moving items (including unavailable ones) as SLOW_MOVING
    // so they sink to the bottom of the list in sorting.
    return InventoryStatus.SLOW_MOVING;
  }

  private getDefaultOrderAmount(input: {
    status: InventoryStatus;
    productType: ProductType | null;
    currentStock: number;
    lowStockLevel: number;
    shortageAmount: number;
  }): number {
    if (input.productType === ProductType.SLOW) {
      if (input.status === InventoryStatus.NEEDS_FULFILLMENT) {
        return Math.max(input.shortageAmount, 0);
      }
      return 0;
    }

    if (input.productType === ProductType.FAST && this.fastMovingPriorityStatuses.has(input.status)) {
      return Math.max(input.lowStockLevel - input.currentStock + 1, 0);
    }

    return Math.max(input.shortageAmount, 0);
  }

  private sortByStatusPriority(items: InventoryItem[]): InventoryItem[] {
    return [...items].sort((left, right) => {
      const priorityDiff = this.getStatusPriority(left.status) - this.getStatusPriority(right.status);
      if (priorityDiff !== 0) {
        return priorityDiff;
      }

      return left.productName.localeCompare(right.productName);
    });
  }

  private getStatusPriority(status: InventoryStatus): number {
    switch (status) {
      case InventoryStatus.NEEDS_FULFILLMENT: return 0;
      case InventoryStatus.OUT_OF_STOCK: return 1;
      case InventoryStatus.CRITICAL: return 2;
      case InventoryStatus.LOW_STOCK: return 3;
      case InventoryStatus.IN_STOCK: return 4;
      case InventoryStatus.UNAVAILABLE: return 5;
      case InventoryStatus.SLOW_MOVING: return 6;
      default: return 7;
    }
  }

  private loadPage(page: number, fetchVersion: number, replaceItems: boolean): void {
    const warehouseId = this.currentWarehouseId;
    if (!warehouseId) {
      return;
    }

    if (replaceItems) {
      this.loading = true;
      this.isLoadingMore = false;
    } else {
      this.isLoadingMore = true;
    }

    this.inventoryApi
      .getAll(warehouseId, {
        page,
        page_size: this.pageSize,
        time: InventoryReportTime.CLOSING,
        // PO pickers need all catalog items (empty/new warehouses have no active stocks).
        // Transfer pickers need all items at the source regardless of active status there.
        include_all: (this.isPurchaseOrder || this.isTransferOrder) ? true : false,
      })
      .subscribe({
        next: (response) => {
          if (fetchVersion !== this.fetchVersion) {
            return;
          }

          const incoming = response.data.map((inv) => this.toInventoryItem(inv));
          this.currentPage = response.meta?.currentPage ?? page;
          this.lastPage = response.meta?.lastPage ?? this.currentPage;
          this.hasMore = this.currentPage < this.lastPage;

          this.allItems = replaceItems
            ? incoming
            : this.mergeItems(this.allItems, incoming);

          this.applyFilters();
          this.updateCount();
          this.cdr.detectChanges();
        },
        error: () => {
          if (fetchVersion !== this.fetchVersion) {
            return;
          }
          this.loading = false;
          this.isLoadingMore = false;
          this.cdr.detectChanges();
        },
        complete: () => {
          if (fetchVersion !== this.fetchVersion) {
            return;
          }
          this.loading = false;
          this.isLoadingMore = false;
          this.cdr.detectChanges();
        },
      });
  }

  private toInventoryItem(inv: Inventory): InventoryItem {
    const available = inv.good + inv.semiDamaged + inv.damaged - inv.reserved;
    const rawStatus: InventoryStatus = inv.status as InventoryStatus || InventoryStatus.IN_STOCK;
    const productType = inv.variation?.product?.type ?? null;
    const itemStatus = this.getEffectiveStatus(rawStatus, productType);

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
      orderAmount: this.getDefaultOrderAmount({
        status: itemStatus,
        productType,
        currentStock: available,
        lowStockLevel: inv.lowStockLevel,
        shortageAmount: available < 0 ? Math.abs(available) : 0,
      }),
      status: itemStatus,
      productType,
      unit: (inv.variation?.product as { unit?: string })?.unit || 'Units',
      selected: false,
    };
  }

  private mergeItems(existing: InventoryItem[], incoming: InventoryItem[]): InventoryItem[] {
    const selectedByKey = new Map(existing.map((item) => [item.variationId, item.selected]));
    const merged = new Map<number, InventoryItem>();

    for (const item of existing) {
      merged.set(item.variationId ?? Number(item.id), item);
    }

    for (const item of incoming) {
      const key = item.variationId ?? Number(item.id);
      merged.set(key, {
        ...item,
        selected: selectedByKey.get(key) ?? false,
      });
    }

    return Array.from(merged.values());
  }
}
