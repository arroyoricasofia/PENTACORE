import { Title } from '@angular/platform-browser';
import {
  Component,
  EventEmitter,
  Input,
  Output,
  OnChanges,
  inject,
  OnInit,
  SimpleChanges,
} from '@angular/core';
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
import {
  Inventory,
  InventoryReportTime,
  InventoryStatus,
  ProductType,
  SupplyType,
} from '@pentacore/models';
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
  productType: ProductType | null;
  alertLevel: number;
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
export class SelectFromNeededModal implements OnChanges, OnInit {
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
      label: key
        .replace(/_/g, ' ')
        .toLowerCase()
        .replace(/\b\w/g, l => l.toUpperCase()),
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
    const fetchVersion = ++this.fetchVersion;
    if (!warehouseId) {
      this.allItems = [];
      this.hasMore = false;
      this.currentPage = 1;
      this.lastPage = 1;
      this.applyFilters();
      return;
    }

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
    const reachedBottom =
      element.scrollTop + element.clientHeight >= element.scrollHeight - threshold;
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

    this.filteredItems = this.sortByStatusPriority(
      this.allItems.filter(item => {
        const matchesSearch =
          !q ||
          item.productName.toLowerCase().includes(q) ||
          item.sku.toLowerCase().includes(q) ||
          item.variant.toLowerCase().includes(q);

        const matchesStatus = this.activeStatus === 'all' || item.status === this.activeStatus;

        return matchesSearch && matchesStatus;
      })
    );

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

    const selected = this.allItems
      .filter(i => i.selected)
      .map(i => ({
        ...i,
        variationId: Number(i.id),
        amount: i.orderAmount ?? 0,
        supply: selectedSupply,
      }));
    this.itemsSelected.emit(selected);
    this.visibleChange.emit(false);
  }

  getDisplayStock(item: SupplyItem): number {
    switch (this.selectedSupplyType) {
      case SupplyType.GOOD:
        return item.stockGood;
      case SupplyType.SEMI_DAMAGED:
        return item.stockSemiDamaged;
      case SupplyType.DAMAGED:
        return item.stockDamaged;
      default:
        return item.currentStock;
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
    productType: ProductType | null
  ): InventoryStatus {
    if (productType !== ProductType.SLOW) {
      return status;
    }

    if (status === InventoryStatus.NEEDS_FULFILLMENT) {
      return status;
    }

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

    if (
      input.productType === ProductType.FAST &&
      this.fastMovingPriorityStatuses.has(input.status)
    ) {
      return Math.max(input.lowStockLevel - input.currentStock + 1, 0);
    }

    return Math.max(input.shortageAmount, 0);
  }

  private sortByStatusPriority(items: SupplyItem[]): SupplyItem[] {
    return [...items].sort((left, right) => {
      const priorityDiff =
        this.getStatusPriority(left.status) - this.getStatusPriority(right.status);
      if (priorityDiff !== 0) {
        return priorityDiff;
      }

      return left.productName.localeCompare(right.productName);
    });
  }

  private getStatusPriority(status: InventoryStatus): number {
    switch (status) {
      case InventoryStatus.NEEDS_FULFILLMENT:
        return 0;
      case InventoryStatus.OUT_OF_STOCK:
        return 1;
      case InventoryStatus.CRITICAL:
        return 2;
      case InventoryStatus.LOW_STOCK:
        return 3;
      case InventoryStatus.IN_STOCK:
        return 4;
      case InventoryStatus.UNAVAILABLE:
        return 5;
      case InventoryStatus.SLOW_MOVING:
        return 6;
      default:
        return 7;
    }
  }

  private loadPage(page: number, fetchVersion: number, replaceItems: boolean): void {
    const warehouseId = this.warehouseId;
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
        include_all: false,
      })
      .pipe(
        finalize(() => {
          if (fetchVersion !== this.fetchVersion) {
            return;
          }
          this.loading = false;
          this.isLoadingMore = false;
        })
      )
      .subscribe({
        next: response => {
          if (fetchVersion !== this.fetchVersion) {
            return;
          }

          const incoming = response.data
            .map(inv => this.toSupplyItem(inv))
            .filter(item => this.neededStatuses.has(item.status));

          this.currentPage = response.meta?.currentPage ?? page;
          this.lastPage = response.meta?.lastPage ?? this.currentPage;
          this.hasMore = this.currentPage < this.lastPage;

          this.allItems = replaceItems ? incoming : this.mergeItems(this.allItems, incoming);

          this.applyFilters();
          this.updateCount();
        },
        error: () => {
          if (fetchVersion !== this.fetchVersion) {
            return;
          }
        },
      });
  }

  private toSupplyItem(inv: Inventory): SupplyItem {
    const available = inv.good + inv.semiDamaged + inv.damaged - inv.reserved;
    const rawStatus: InventoryStatus = (inv.status as InventoryStatus) || InventoryStatus.LOW_STOCK;
    const productType = inv.variation?.product?.type ?? null;
    const itemStatus = this.getEffectiveStatus(rawStatus, productType);
    const shortageAmount = available < 0 ? Math.abs(available) : 0;

    return {
      id: inv.variationId.toString(),
      productName: inv.variation?.product?.name || 'Unknown Product',
      variant: inv.variation?.name || 'Unknown Variant',
      sku: inv.variation?.sku || 'N/A',
      currentStock: available,
      stockGood: inv.good,
      stockSemiDamaged: inv.semiDamaged,
      stockDamaged: inv.damaged,
      orderAmount: this.getDefaultOrderAmount({
        status: itemStatus,
        productType,
        currentStock: available,
        lowStockLevel: inv.lowStockLevel,
        shortageAmount,
      }),
      status: itemStatus,
      productType,
      alertLevel: inv.lowStockLevel,
      unit: (inv.variation?.product as { measurement?: string })?.measurement || 'pcs',
      selected: false,
    };
  }

  private mergeItems(existing: SupplyItem[], incoming: SupplyItem[]): SupplyItem[] {
    const selectedByKey = new Map(
      existing.map(item => [item.variationId ?? Number(item.id), item.selected])
    );
    const merged = new Map<number, SupplyItem>();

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
