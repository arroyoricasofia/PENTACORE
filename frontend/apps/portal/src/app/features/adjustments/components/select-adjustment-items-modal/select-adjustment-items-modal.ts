import {
  Component,
  EventEmitter,
  Input,
  Output,
  OnChanges,
  inject,
  ChangeDetectorRef,
  SimpleChanges,
} from '@angular/core';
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
import { PaginatorModule } from 'primeng/paginator';
import { InventoryApiService } from '../../../inventory/services/inventory-api';
import {
  Inventory,
  InventoryReportTime,
  InventoryStatus,
  SupplyType,
  Variation,
} from '@pentacore/models';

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
  isLoadingMore = false;
  hasMore = false;
  allSelected = false;
  selectedCount = 0;

  page = 1;
  pageSize = 50;
  totalRecords = 0;
  private currentPage = 1;
  private lastPage = 1;
  private fetchVersion = 0;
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
    if (!this.warehouseId) {
      this.allItems = [];
      this.hasMore = false;
      this.currentPage = 1;
      this.lastPage = 1;
      this.applyFilters();
      return;
    }

    const fetchVersion = ++this.fetchVersion;
    this.loading = true;
    this.currentPage = 1;
    this.lastPage = 1;
    this.hasMore = false;
    this.loadPage(1, fetchVersion, true);
  }

  private loadPage(page: number, fetchVersion: number, replaceItems: boolean): void {
    if (replaceItems) {
      this.loading = true;
      this.isLoadingMore = false;
    } else {
      this.isLoadingMore = true;
    }

    this.inventoryApi
      .getAll(this.warehouseId, {
        page,
        page_size: this.pageSize,
        time: InventoryReportTime.CLOSING,
        include_all: false,
      })
      .subscribe({
        next: response => {
          if (fetchVersion !== this.fetchVersion) {
            return;
          }

          const incoming = response.data.map((inv: Inventory) => {
            const variation = inv.variation as
              | (Variation & { product?: { unit?: string } | null })
              | null;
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
              unit: variation?.product?.measurement || 'pcs',
              selected: this.selectedItemsMap.has(itemId),
            };
          });

          this.currentPage = response.meta?.currentPage ?? page;
          this.lastPage = response.meta?.lastPage ?? this.currentPage;
          this.hasMore = this.currentPage < this.lastPage;
          this.totalRecords = response.meta?.total ?? this.totalRecords;

          this.allItems = replaceItems ? incoming : this.mergeItems(this.allItems, incoming);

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

  private mergeItems(
    existing: AdjustmentInventoryItem[],
    incoming: AdjustmentInventoryItem[]
  ): AdjustmentInventoryItem[] {
    const selectedByKey = new Map(existing.map(item => [item.variationId, item.selected]));
    const merged = new Map<number, AdjustmentInventoryItem>();

    for (const item of existing) {
      merged.set(item.variationId, item);
    }

    for (const item of incoming) {
      const key = item.variationId;
      merged.set(key, {
        ...item,
        selected: selectedByKey.get(key) ?? this.selectedItemsMap.has(item.id),
      });
    }

    return Array.from(merged.values());
  }

  resetModal(): void {
    this.searchQuery = '';
    this.activeStatus = 'all';
    this.selectedSupplyType = SupplyType.GOOD as string;
    this.allItems.forEach(i => (i.selected = false));
    this.allSelected = false;
    this.selectedCount = 0;
    this.currentPage = 1;
    this.lastPage = 1;
    this.hasMore = false;
    this.selectedItemsMap.clear();
  }

  applyFilters(): void {
    const q = this.searchQuery.toLowerCase();

    this.filteredItems = this.allItems.filter(
      item =>
        (this.activeStatus === 'all' || item.status === this.activeStatus) &&
        (!q ||
          item.productName.toLowerCase().includes(q) ||
          item.sku.toLowerCase().includes(q) ||
          item.variant.toLowerCase().includes(q))
    );

    this.updateSelectAll();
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

  setStatus(status: string): void {
    this.activeStatus = status;
    this.applyFilters();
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

  updateCount(): void {
    this.selectedCount = this.selectedItemsMap.size;
  }

  updateSelectAll(): void {
    this.allSelected = this.filteredItems.length > 0 && this.filteredItems.every(i => i.selected);
  }

  onAddSelected(): void {
    const selected = Array.from(this.selectedItemsMap.values()).map(item => ({
      ...item,
      supply: this.selectedSupplyType as SupplyType,
    }));
    this.itemsSelected.emit(selected);
    this.visibleChange.emit(false);
  }

  getDisplayStock(item: AdjustmentInventoryItem): number {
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
}
