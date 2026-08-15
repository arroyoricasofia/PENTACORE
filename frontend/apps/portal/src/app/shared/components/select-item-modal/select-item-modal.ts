import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  ChangeDetectorRef,
  inject,
  SimpleChanges,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { CheckboxModule } from 'primeng/checkbox';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { AutoCompleteCompleteEvent, AutoCompleteModule } from 'primeng/autocomplete';
import { SkeletonModule } from 'primeng/skeleton';
import { InventoryApiService } from '../../../features/inventory/services/inventory-api';
import { Inventory, InventoryReportTime, InventoryStatus, Variation } from '@pentacore/models';

/** The shape of each item emitted to the parent on confirm. */
export interface SelectedItem {
  /** Variation numeric ID */
  variationId: number;
  productName: string;
  variant: string;
  sku: string;
  unit: string;
  /** Usable (good) stock in the given warehouse (or across all warehouses). */
  stockGood: number;
  stockSemiDamaged: number;
  stockDamaged: number;
  supplierStock?: number | null;
}

/** Internal display row — extends SelectedItem with UI state. */
interface InventoryRow extends SelectedItem {
  /** Key used for the selection map: variationId.toString() */
  id: string;
  status: InventoryStatus;
  selected: boolean;
}

@Component({
  selector: 'app-select-item-modal',
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    DialogModule,
    CheckboxModule,
    InputGroupModule,
    InputGroupAddonModule,
    AutoCompleteModule,
    SkeletonModule,
  ],
  templateUrl: './select-item-modal.html',
  styleUrl: './select-item-modal.scss',
})
export class SelectItemModal implements OnChanges {
  /** Controls dialog visibility — supports two-way binding via [(visible)] */
  @Input() visible = false;

  /**
   * Optional warehouse UUID.
   * - When provided: loads inventory for that specific warehouse.
   * - When omitted (null/undefined/''): loads across all warehouses via /inventory.
   */
  @Input() warehouseId?: string | null;

  /** Customise the dialog header. */
  @Input() header = 'Select Items';

  /** Emitted when the user clicks "Add Selected Items". */
  @Output() itemsSelected = new EventEmitter<SelectedItem[]>();

  /** Two-way binding helper so parents can use [(visible)]. */
  @Output() visibleChange = new EventEmitter<boolean>();

  @Input() supplierId?: string | null;

  get showSupplierStockColumn(): boolean {
    return !!(this.supplierId && this.supplierId.trim());
  }

  private inventoryApi = inject(InventoryApiService);
  private cdr = inject(ChangeDetectorRef);

  // ── State ─────────────────────────────────────────────────
  loading = false;
  isLoadingMore = false;
  hasMore = false;
  searchQuery = '';
  searchSuggestions: string[] = [];
  allSelected = false;
  selectedCount = 0;

  private allItems: InventoryRow[] = [];
  filteredItems: InventoryRow[] = [];
  private selectedItemsMap = new Map<string, InventoryRow>();

  private currentPage = 1;
  private lastPage = 1;
  private fetchVersion = 0;
  private readonly pageSize = 50;

  // ── Lifecycle ─────────────────────────────────────────────
  ngOnChanges(changes: SimpleChanges): void {
    const opened = changes['visible']?.currentValue === true;
    const warehouseSwapped = changes['warehouseId'] && this.visible;

    if (opened) {
      this.resetModal();
      this.fetchInventory();
    } else if (warehouseSwapped) {
      this.fetchInventory();
    }
  }

  // ── Fetching ──────────────────────────────────────────────
  fetchInventory(): void {
    const fetchVersion = ++this.fetchVersion;
    this.loading = true;
    this.currentPage = 1;
    this.lastPage = 1;
    this.hasMore = false;
    this.allItems = [];
    this.filteredItems = [];
    this.cdr.detectChanges();
    this.loadPage(1, fetchVersion, true);
  }

  private loadPage(page: number, fetchVersion: number, replace: boolean): void {
    if (replace) {
      this.loading = true;
      this.isLoadingMore = false;
    } else {
      this.isLoadingMore = true;
    }

    // Pass warehouseId only when it is a non-empty string; otherwise null → /inventory
    const wid = this.warehouseId && this.warehouseId.trim() ? this.warehouseId : null;

    this.inventoryApi
      .getAll(wid, {
        page,
        page_size: this.pageSize,
        time: InventoryReportTime.CLOSING,
        include_all: true,
        supplier_id: this.supplierId && this.supplierId.trim() ? this.supplierId : undefined,
      })
      .subscribe({
        next: response => {
          if (fetchVersion !== this.fetchVersion) return;

          const incoming = response.data.map((inv: Inventory): InventoryRow => {
            const rawInv = inv as unknown as Record<string, unknown>;
            const variation = (inv.variation ?? rawInv['variation']) as
              | (Variation & { product?: { unit?: string; measurement?: string } | null })
              | null;

            const varId = Number(inv.variationId ?? rawInv['variation_id'] ?? rawInv['variationId'] ?? 0);
            const key = varId.toString();

            const goodVal = Number(inv.good ?? rawInv['good'] ?? 0);
            const semiDamagedVal = Number(
              inv.semiDamaged ?? rawInv['semi_damaged'] ?? rawInv['semiDamaged'] ?? 0
            );
            const damagedVal = Number(inv.damaged ?? rawInv['damaged'] ?? 0);
            const supplierStockVal = (inv.supplierStocks ?? rawInv['supplier_stocks'] ?? null) as number | null;

            return {
              id: key,
              variationId: varId,
              productName: variation?.product?.name ?? (rawInv['product_name'] as string) ?? 'Unknown Product',
              variant: variation?.name ?? (rawInv['variant'] as string) ?? 'N/A',
              sku: variation?.sku ?? (rawInv['sku'] as string) ?? 'N/A',
              unit: variation?.product?.measurement ?? 'pcs',
              stockGood: goodVal,
              stockSemiDamaged: semiDamagedVal,
              stockDamaged: damagedVal,
              status: (inv.status as InventoryStatus) ?? InventoryStatus.IN_STOCK,
              selected: this.selectedItemsMap.has(key),
              supplierStock: supplierStockVal,
            };
          });

          this.currentPage = response.meta?.currentPage ?? page;
          this.lastPage = response.meta?.lastPage ?? this.currentPage;
          this.hasMore = this.currentPage < this.lastPage;

          this.allItems = replace ? incoming : this.mergeItems(this.allItems, incoming);
          this.applyFilter();
          this.updateCount();
          this.loading = false;
          this.isLoadingMore = false;
          this.cdr.detectChanges();
        },
        error: () => {
          if (fetchVersion !== this.fetchVersion) return;
          this.loading = false;
          this.isLoadingMore = false;
          this.cdr.detectChanges();
        },
      });
  }

  private mergeItems(existing: InventoryRow[], incoming: InventoryRow[]): InventoryRow[] {
    const merged = new Map<string, InventoryRow>(existing.map(i => [i.id, i]));
    for (const item of incoming) {
      merged.set(item.id, {
        ...item,
        selected: merged.get(item.id)?.selected ?? this.selectedItemsMap.has(item.id),
      });
    }
    return Array.from(merged.values());
  }

  // ── Infinite scroll ────────────────────────────────────────
  onTableScroll(event: Event): void {
    if (!this.hasMore || this.loading || this.isLoadingMore) return;
    const el = event.target as HTMLElement;
    const nearBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 64;
    if (nearBottom) this.loadPage(this.currentPage + 1, this.fetchVersion, false);
  }

  // ── Search ────────────────────────────────────────────────
  onSearch(event: AutoCompleteCompleteEvent): void {
    const q = event.query.toLowerCase();
    const suggestions = new Set<string>();
    this.allItems.forEach(i => {
      if (i.productName.toLowerCase().includes(q)) suggestions.add(i.productName);
      if (i.sku.toLowerCase().includes(q)) suggestions.add(i.sku);
      if (i.variant.toLowerCase().includes(q)) suggestions.add(i.variant);
    });
    this.searchSuggestions = Array.from(suggestions);
    this.searchQuery = event.query;
    this.applyFilter();
  }

  onSearchSelect(): void {
    this.applyFilter();
  }

  onSearchClear(): void {
    this.searchQuery = '';
    this.applyFilter();
  }

  // ── Filtering ─────────────────────────────────────────────
  applyFilter(): void {
    const q = this.searchQuery.toLowerCase();
    this.filteredItems = !q
      ? [...this.allItems]
      : this.allItems.filter(
          i =>
            i.productName.toLowerCase().includes(q) ||
            i.sku.toLowerCase().includes(q) ||
            i.variant.toLowerCase().includes(q)
        );
    this.updateSelectAll();
  }

  // ── Selection ─────────────────────────────────────────────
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

  private updateCount(): void {
    this.selectedCount = this.selectedItemsMap.size;
  }

  private updateSelectAll(): void {
    this.allSelected = this.filteredItems.length > 0 && this.filteredItems.every(i => i.selected);
  }

  // ── Confirm / Cancel ──────────────────────────────────────
  onConfirm(): void {
    const items: SelectedItem[] = Array.from(this.selectedItemsMap.values()).map(
      ({ id: _id, status: _status, selected: _selected, ...rest }) => rest
    );
    this.itemsSelected.emit(items);
    this.close();
  }

  onClose(): void {
    this.close();
  }

  private close(): void {
    this.visibleChange.emit(false);
  }

  // ── Reset ─────────────────────────────────────────────────
  resetModal(): void {
    this.searchQuery = '';
    this.searchSuggestions = [];
    this.allSelected = false;
    this.selectedCount = 0;
    this.currentPage = 1;
    this.lastPage = 1;
    this.hasMore = false;
    this.allItems = [];
    this.filteredItems = [];
    this.selectedItemsMap.clear();
  }

  // ── Display helpers ───────────────────────────────────────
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
      case InventoryStatus.OUT_OF_STOCK: return 'Out of Stock';
      case InventoryStatus.CRITICAL: return 'Critical';
      case InventoryStatus.LOW_STOCK: return 'Low Stock';
      case InventoryStatus.SLOW_MOVING: return 'Slow Moving';
      case InventoryStatus.BACKORDER: return 'Backorder';
      case InventoryStatus.UNAVAILABLE: return 'Unavailable';
      case InventoryStatus.IN_STOCK: default: return 'Normal';
    }
  }

  /** Total stock across all supply types for display when no warehouse is specified. */
  getTotalStock(item: InventoryRow): number {
    return item.stockGood + item.stockSemiDamaged + item.stockDamaged;
  }

  get showWarehouseStockColumns(): boolean {
    return !!(this.warehouseId && this.warehouseId.trim());
  }
}
