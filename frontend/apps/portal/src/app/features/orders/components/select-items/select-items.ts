import {
  Component,
  EventEmitter,
  Input,
  Output,
  inject,
  OnInit,
  ChangeDetectorRef,
  signal,
  ElementRef,
  ViewChild,
  DestroyRef,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { SelectModule } from 'primeng/select';
import { MessageService } from 'primeng/api';
import { InventoryApiService } from '../../../inventory/services/inventory-api';
import { Inventory, SupplyType, InventoryReportTime, Variation } from '@pentacore/models';
import { Subject, debounceTime, switchMap, catchError, of } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { TableModule } from 'primeng/table';
import { SkeletonModule } from 'primeng/skeleton';

export interface SelectedItem {
  variationId: number;
  description: string;
  qty: number;
  unitPrice: number;
  supply: SupplyType;
  total: number;
  unit: string;
}

@Component({
  selector: 'app-select-items',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    ButtonModule,
    InputTextModule,
    InputGroupModule,
    InputGroupAddonModule,
    SelectModule,
    IconFieldModule,
    InputIconModule,
    TableModule,
    SkeletonModule,
  ],
  templateUrl: './select-items.html',
  styleUrl: './select-items.scss',
})
export class SelectItems implements OnInit {
  private inventoryApi = inject(InventoryApiService);
  private cdr = inject(ChangeDetectorRef);
  private destroyRef = inject(DestroyRef);
  private messageService = inject(MessageService);

  @ViewChild('searchInput') searchInputRef!: ElementRef<HTMLInputElement>;

  @Input() warehouseId: string | null = null;
  @Input() customerDiscountsMap = new Map<number, number>();
  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  /** Emits the full batch of staged items when the user confirms the session. */
  @Output() itemsAdded = new EventEmitter<SelectedItem[]>();

  searchQuery = '';
  private searchSubject = new Subject<string>();

  searchResults: Inventory[] = [];
  loading = false;
  hasSearched = false;

  selectedInventory: Inventory | null = null;
  selectedSupply: SupplyType | null = null;
  SupplyTypeEnum = SupplyType;
  quantity: number | null = null;
  price: number | null = null;
  total = 0;

  /** Items accumulated in the current selection session. */
  readonly stagedItems = signal<SelectedItem[]>([]);

  ngOnInit(): void {
    this.searchSubject
      .pipe(
        debounceTime(300),
        switchMap(query => {
          this.loading = true;
          this.cdr.markForCheck();
          return this.inventoryApi
            .getAll(this.warehouseId, {
              query: query.trim() || undefined,
              page: 1,
              page_size: 50,
              time: InventoryReportTime.END_OF_DAY,
              include_all: false,
            })
            .pipe(
              catchError(err => {
                console.error('[SelectItems] Failed to load inventory:', err);
                return of({ data: [] });
              })
            );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(res => {
        this.searchResults = res.data ?? [];
        this.loading = false;
        this.hasSearched = true;
        this.cdr.markForCheck();
      });
  }

  onDialogShow(): void {
    this.searchQuery = '';
    this.searchResults = [];
    this.hasSearched = false;
    this.selectedInventory = null;
    this.selectedSupply = null;
    this.quantity = null;
    this.price = null;
    this.total = 0;
    this.loadInventory('');
  }

  onSearch(event: Event) {
    const target = event.target as HTMLInputElement;
    this.searchQuery = target.value;
    this.searchSubject.next(target.value);
  }

  loadInventory(query = '') {
    this.searchQuery = query;
    this.searchSubject.next(query);
  }

  selectResult(inventory: Inventory) {
    this.selectedInventory = inventory;
    this.selectedSupply = null;
    this.quantity = null;
    this.price = null;
    this.calculateTotal();
  }

  selectSupply(type: SupplyType) {
    this.selectedSupply = type;
    if (type === SupplyType.GOOD && this.selectedInventory?.variation) {
      this.price = this.getVariationPrice(this.selectedInventory.variation, this.warehouseId);
    } else {
      this.price = null;
    }
    this.calculateTotal();
  }

  getVariationPrice(variation: Variation | null | undefined, warehouseId: string | null): number {
    if (!variation) return 0;

    const varId = Number(variation.id);
    if (!isNaN(varId) && this.customerDiscountsMap && this.customerDiscountsMap.has(varId)) {
      const discountPrice = this.customerDiscountsMap.get(varId);
      if (discountPrice !== undefined && discountPrice !== null && !isNaN(discountPrice)) {
        return discountPrice;
      }
    }

    if (variation.prices && variation.prices.length > 0) {
      if (warehouseId) {
        const customPrice = variation.prices.find(
          (p: { warehouseId?: string | null; warehouse_id?: string | null; price?: number | string | null }) =>
            p.warehouseId === warehouseId || p.warehouse_id === warehouseId
        );
        if (customPrice && customPrice.price !== null && customPrice.price !== undefined) {
          return Number(customPrice.price);
        }
      }
      const defaultPrice =
        variation.prices.find(
          (p: { warehouse?: { isDefault?: boolean; is_default?: boolean } | null; price?: number | string | null }) =>
            p.warehouse?.isDefault || p.warehouse?.is_default
        ) ?? variation.prices[0];
      if (defaultPrice && defaultPrice.price !== null && defaultPrice.price !== undefined) {
        return Number(defaultPrice.price);
      }
    }
    return Number(variation.srp ?? 0);
  }

  hasCustomerDiscount(variationId?: number | string | null): boolean {
    if (!variationId) return false;
    const varId = Number(variationId);
    return !isNaN(varId) && (this.customerDiscountsMap?.has(varId) ?? false);
  }

  calculateTotal() {
    this.total = (this.quantity ?? 0) * (this.price ?? 0);
  }

  /** Validates and stages the current item, then returns to the search view. */
  stageItem() {
    if (!this.selectedInventory) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Item Required',
        detail: 'Please search and select an item.',
        life: 3000,
      });
      return;
    }
    if (!this.selectedSupply) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Supply Type Required',
        detail: 'Please select a supply state (Good, Semi-Damaged, or Damaged).',
        life: 3000,
      });
      return;
    }
    if (!this.quantity || this.price === null || this.price === undefined) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Missing Fields',
        detail: 'Please enter quantity and price.',
        life: 3000,
      });
      return;
    }

    const supplyLabel =
      this.selectedSupply === SupplyType.GOOD
        ? 'Good'
        : this.selectedSupply === SupplyType.SEMI_DAMAGED
          ? 'Semi-Damaged'
          : 'Damaged';

    const staged: SelectedItem = {
      variationId: this.selectedInventory.variationId,
      description: `${this.selectedInventory.variation?.name} (${supplyLabel})`,
      qty: this.quantity,
      unitPrice: this.price,
      supply: this.selectedSupply,
      total: this.total,
      unit: this.selectedInventory.variation?.product?.measurement || 'pcs',
    };

    this.stagedItems.update(prev => [...prev, staged]);

    this.messageService.add({
      severity: 'success',
      summary: 'Added to Selection',
      detail: `${this.selectedInventory.variation?.name} has been staged. Search for another item or confirm.`,
      life: 2500,
    });

    // Return to search view so the user can pick the next item immediately.
    this.selectedInventory = null;
    this.selectedSupply = null;
    this.quantity = null;
    this.price = null;
    this.total = 0;

    setTimeout(() => this.searchInputRef?.nativeElement?.focus(), 100);
  }

  removeStagedItem(index: number) {
    this.stagedItems.update(prev => prev.filter((_, i) => i !== index));
  }

  /** Emits all staged items to the parent and closes the modal. */
  finishAndAddAll() {
    if (this.stagedItems().length === 0) return;
    this.itemsAdded.emit(this.stagedItems());
    this.close();
  }

  close() {
    this.visible = false;
    this.visibleChange.emit(false);
    this.reset();
  }

  reset() {
    this.selectedInventory = null;
    this.selectedSupply = null;
    this.quantity = null;
    this.price = null;
    this.total = 0;
    this.searchQuery = '';
    this.searchResults = [];
    this.hasSearched = false;
    this.stagedItems.set([]);
  }

  get canStage(): boolean {
    return (
      !!this.selectedInventory &&
      !!this.selectedSupply &&
      !!this.quantity &&
      (this.quantity ?? 0) > 0 &&
      this.price !== null
    );
  }
}
