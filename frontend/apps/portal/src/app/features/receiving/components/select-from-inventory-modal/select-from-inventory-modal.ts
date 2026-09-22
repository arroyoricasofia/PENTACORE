import {
  Component,
  EventEmitter,
  Input,
  Output,
  OnChanges,
  OnInit,
  OnDestroy,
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
import { SelectModule } from 'primeng/select';
import { Subject, Subscription } from 'rxjs';
import { debounceTime } from 'rxjs/operators';

import { InventoryApiService } from '../../../inventory/services/inventory-api';
import {
  Inventory,
  InventoryReportTime,
  InventoryStatus,
  ProductType,
  SupplyType,
} from '@pentacore/models';

export interface InventoryItem {
  id: string;
  productName: string;
  variant: string;
  sku: string;
  alertLevel: number;
  currentStock: number;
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
  bufferStock: number;
  supplierStock?: number | null;
  buyingPrice: number | null;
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
    SelectModule,
  ],
  templateUrl: './select-from-inventory-modal.html',
  styleUrl: './select-from-inventory-modal.scss',
})
export class SelectFromInventoryModal implements OnChanges, OnInit, OnDestroy {
  @Input() visible = false;
  @Input() warehouseId = '';
  @Input() isTransferOrder = false;
  @Input() isPurchaseOrder = false;
  @Input() sourceWarehouseId?: string;
  @Input() existingVariationIds: number[] = [];
  @Input() supplierId?: string | null;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() itemsSelected = new EventEmitter<InventoryItem[]>();

  get showSupplierStockColumn(): boolean {
    return !!(this.supplierId && this.supplierId.trim());
  }

  private inventoryApi = inject(InventoryApiService);
  private cdr = inject(ChangeDetectorRef);

  readonly InventoryStatus = InventoryStatus;
  readonly ProductType = ProductType;

  searchQuery = '';
  private searchSubject = new Subject<void>();
  private searchSub?: Subscription;

  ngOnInit(): void {
    this.searchSub = this.searchSubject.pipe(debounceTime(300)).subscribe(() => {
      this.allItems = [];
      this.fetchInventory();
    });
  }

  ngOnDestroy(): void {
    this.searchSub?.unsubscribe();
  }

  onSearchInput(): void {
    this.searchSubject.next();
  }

  onSearchClear(): void {
    this.searchQuery = '';
    this.allItems = [];
    this.fetchInventory();
  }

  activeStatus = 'all';
  selectedMovementType: string | null = null;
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
    InventoryStatus.BACKORDER,
  ]);

  readonly movementTypeOptions = [
    { label: 'All Movement Types', value: null, icon: 'pi pi-tag' },
    { label: 'Regular Stock', value: ProductType.FAST, icon: 'pi pi-bolt' },
    { label: 'For Order', value: ProductType.SLOW, icon: 'pi pi-hourglass' },
  ];

  readonly statusTabs: StatusTab[] = [
    { label: 'All', value: 'all' },
    { label: 'Backorder', value: InventoryStatus.BACKORDER },
    { label: 'In Stock', value: InventoryStatus.IN_STOCK },
    { label: 'Low Stock', value: InventoryStatus.LOW_STOCK },
    { label: 'Critical', value: InventoryStatus.CRITICAL },
    { label: 'Out of Stock', value: InventoryStatus.OUT_OF_STOCK },
    { label: 'Unavailable', value: InventoryStatus.UNAVAILABLE },
  ];

  readonly supplyTypeOptions: SupplyTypeOption[] = Object.entries(SupplyType).map(
    ([key, value]) => ({
      label: key
        .replace(/_/g, ' ')
        .toLowerCase()
        .replace(/\b\w/g, l => l.toUpperCase()),
      value: value as string,
    })
  );

  allItems: InventoryItem[] = [];
  filteredItems: InventoryItem[] = [];
  noSourceSelected = false;
  private currentWarehouseId = '';

  ngOnChanges(changes: SimpleChanges): void {
    const visibilityChanged = changes['visible'] && changes['visible'].currentValue === true;
    const warehouseChanged = changes['warehouseId'] && this.visible;
    const supplierChanged = changes['supplierId'] && this.visible;

    if (visibilityChanged || warehouseChanged || supplierChanged) {
      if (visibilityChanged) {
        this.resetModal();
      }
      this.fetchInventory();
    }
  }

  fetchInventory(): void {
    const warehouseIdToUse =
      this.isTransferOrder && this.sourceWarehouseId ? this.sourceWarehouseId : this.warehouseId;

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

    this.currentWarehouseId = warehouseIdToUse;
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

  isItemAlreadyAdded(item: InventoryItem): boolean {
    const varId = item.variationId ?? Number(item.id);
    return this.existingVariationIds.includes(varId);
  }

  resetModal(): void {
    this.searchQuery = '';
    this.activeStatus = 'all';
    this.selectedMovementType = null;
    this.selectedSupplyType = SupplyType.GOOD as string;
    this.allItems.forEach(i => (i.selected = false));
    this.allSelected = false;
    this.updateCount();
    this.applyFilters();
  }

  applyFilters(): void {
    const q = this.searchQuery.toLowerCase();

    this.filteredItems = this.sortByStatusPriority(
      this.allItems.filter(
        item =>
          (!this.selectedMovementType || item.productType === this.selectedMovementType) &&
          (!q ||
            item.productName.toLowerCase().includes(q) ||
            item.sku.toLowerCase().includes(q) ||
            item.variant.toLowerCase().includes(q))
      )
    );

    this.updateSelectAll();
  }

  setStatus(status: string): void {
    if (this.activeStatus === status) {
      return;
    }
    this.activeStatus = status;
    this.allItems = [];
    this.fetchInventory();
  }

  toggleItem(item: InventoryItem): void {
    if (this.isItemAlreadyAdded(item)) {
      return;
    }
    item.selected = !item.selected;
    this.onItemSelect();
  }

  onItemSelect(): void {
    this.updateCount();
    this.updateSelectAll();
  }

  updateCount(): void {
    this.selectedCount = this.allItems.filter(i => i.selected && !this.isItemAlreadyAdded(i)).length;
  }

  updateSelectAll(): void {
    const selectable = this.filteredItems.filter(i => !this.isItemAlreadyAdded(i));
    this.allSelected = selectable.length > 0 && selectable.every(i => i.selected);
  }

  onAddSelected(): void {
    const selectedSupply = this.isTransferOrder
      ? (this.selectedSupplyType as SupplyType)
      : SupplyType.GOOD;

    const selected = this.allItems
      .filter(i => i.selected && !this.isItemAlreadyAdded(i))
      .map(i => ({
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
      case InventoryStatus.BACKORDER:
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
      case InventoryStatus.BACKORDER:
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
      case InventoryStatus.BACKORDER:
        return 'Backorder';
      case InventoryStatus.OUT_OF_STOCK:
        return 'Out of Stock';
      case InventoryStatus.LOW_STOCK:
        return 'Low Stock';
      case InventoryStatus.UNAVAILABLE:
        return 'Unavailable';
      case InventoryStatus.IN_STOCK:
        return 'In Stock';
      case InventoryStatus.CRITICAL:
      default:
        return 'Critical';
    }
  }

  private getDefaultOrderAmount(input: {
    status: InventoryStatus;
    productType: ProductType | null;
    currentStock: number;
    lowStockLevel: number;
    bufferStock: number;
    shortageAmount: number;
  }): number {
    // Only auto-fill for priority statuses
    if (!this.fastMovingPriorityStatuses.has(input.status)) {
      return 0;
    }

    // Recommended qty: bring stock up to lowStockLevel + bufferStock
    const target = input.lowStockLevel + input.bufferStock;
    const recommended = target - input.currentStock;
    return Math.max(1, recommended);
  }

  private sortByStatusPriority(items: InventoryItem[]): InventoryItem[] {
    return [...items].sort((left, right) => {
      const priorityDiff =
        this.getStatusPriority(left.status) - this.getStatusPriority(right.status);
      if (priorityDiff !== 0) {
        return priorityDiff;
      }

      return left.variant.localeCompare(right.variant);
    });
  }

  private getStatusPriority(status: InventoryStatus): number {
    switch (status) {
      case InventoryStatus.BACKORDER:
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
      default:
        return 6;
    }
  }

  private loadPage(page: number, fetchVersion: number, replaceItems: boolean): void {
    const warehouseId = this.currentWarehouseId;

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
        include_all: (this.isPurchaseOrder || this.isTransferOrder) && this.activeStatus === 'all',
        status:
          this.activeStatus !== 'all'
            ? [this.activeStatus as InventoryStatus]
            : undefined,
        supplier_id: this.supplierId && this.supplierId.trim() ? this.supplierId : undefined,
        query: this.searchQuery.trim() || undefined,
      })
      .subscribe({
        next: response => {
          if (fetchVersion !== this.fetchVersion) {
            return;
          }

          const incoming = response.data.map(inv => this.toInventoryItem(inv));
          this.currentPage = response.meta?.currentPage ?? page;
          this.lastPage = response.meta?.lastPage ?? this.currentPage;
          this.hasMore = this.currentPage < this.lastPage;

          this.allItems = replaceItems ? incoming : this.mergeItems(this.allItems, incoming);

          this.loading = false;
          this.isLoadingMore = false;
          this.applyFilters();
          this.updateCount();
          this.cdr.markForCheck();
        },
        error: () => {
          if (fetchVersion !== this.fetchVersion) {
            return;
          }
          this.loading = false;
          this.isLoadingMore = false;
          this.cdr.markForCheck();
        },
        complete: () => {
          if (fetchVersion !== this.fetchVersion) {
            return;
          }
          this.loading = false;
          this.isLoadingMore = false;
          this.cdr.markForCheck();
        },
      });
  }

  private toInventoryItem(inv: Inventory): InventoryItem {
    const available = inv.good + inv.semiDamaged + inv.damaged - inv.reserved;
    const itemStatus: InventoryStatus = (inv.status as InventoryStatus) || InventoryStatus.IN_STOCK;
    const productType = inv.variation?.product?.type ?? null;
    const varId = inv.variationId;
    const bufferStock = inv.bufferStock ?? 0;

    return {
      id: varId.toString(),
      variationId: varId,
      inventoryId: inv.id,
      productName: inv.variation?.product?.name || 'Unknown Product',
      variant: inv.variation?.name || 'Unknown Variant',
      sku: inv.variation?.sku || 'N/A',
      alertLevel: inv.lowStockLevel,
      currentStock: available,
      stockGood: inv.good,
      stockSemiDamaged: inv.semiDamaged,
      stockDamaged: inv.damaged,
      bufferStock,
      orderAmount: this.getDefaultOrderAmount({
        status: itemStatus,
        productType,
        currentStock: available,
        lowStockLevel: inv.lowStockLevel,
        bufferStock,
        shortageAmount: available < 0 ? Math.abs(available) : 0,
      }),
      status: itemStatus,
      productType,
      unit: (inv.variation?.product as { measurement?: string })?.measurement || 'pcs',
      selected: false,
      supplierStock: inv.supplierStocks ?? null,
      buyingPrice: inv.variation?.buyingPrice ?? null,
    };
  }

  private mergeItems(existing: InventoryItem[], incoming: InventoryItem[]): InventoryItem[] {
    const selectedByKey = new Map(existing.map(item => [item.variationId, item.selected]));
    const merged = new Map<number, InventoryItem>();

    for (const item of existing) {
      merged.set(item.variationId ?? Number(item.id), item);
    }

    for (const item of incoming) {
      const key = item.variationId ?? Number(item.id);
      const isAlreadyAdded = this.existingVariationIds.includes(key);
      merged.set(key, {
        ...item,
        selected: isAlreadyAdded ? false : (selectedByKey.get(key) ?? false),
      });
    }

    return Array.from(merged.values());
  }
}
