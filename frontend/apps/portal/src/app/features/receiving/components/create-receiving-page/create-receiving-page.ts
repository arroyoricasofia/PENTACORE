import { Title } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DatePickerModule } from 'primeng/datepicker';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';
import { ToastModule } from 'primeng/toast';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import {
  SelectFromNeededModal,
  SupplyItem,
} from '../select-from-needed-modal/select-from-needed-modal';
import {
  InventoryItem,
  SelectFromInventoryModal,
} from '../select-from-inventory-modal/select-from-inventory-modal';

import { PurchaseOrderApiService } from '../../services/purchase-order-api';
import { TransferOrderApiService } from '../../services/transfer-order-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
// import { SupplierApiService } from '../../../suppliers/services/supplier-api';
import { InventoryApiService } from '../../../inventory/services/inventory-api';

import { InventoryOrderType, SupplyType } from '@pentacore/models';
import { PurchaseOrderCreateRequest, TransferOrderCreateRequest } from '@pentacore/validators';
import { forkJoin, map, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

export type OrderType = 'order' | 'transfer';

interface SelectOption {
  label: string;
  value: string;
}

interface StockBreakdown {
  good: number;
  semiDamaged: number;
  damaged: number;
  reserved: number;
}

interface ReceiveItem {
  variationId: number;
  inventoryId: number;
  productName: string;
  variant: string;
  sku: string;
  amount: number;
  unit: string;
  supplyType: SupplyType;
  isDisabled: boolean;
  /** Stock in the destination (receiving) warehouse */
  destinationStock: StockBreakdown;
  /** Stock in the source warehouse (Transfer Orders only) */
  sourceStock: StockBreakdown;
}

@Component({
  selector: 'app-create-receiving-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    SelectModule,
    InputNumberModule,
    InputGroupModule,
    InputGroupAddonModule,
    ConfirmDialogModule,
    SelectButtonModule,
    DatePickerModule,
    ToastModule,
    InputTextModule,
    TextareaModule,
    SelectFromNeededModal,
    SelectFromInventoryModal,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './create-receiving-page.html',
  styleUrl: './create-receiving-page.scss',
})
export class CreateReceivingPage implements OnInit {
  private titleService = inject(Title);

  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

  private purchaseOrderApi = inject(PurchaseOrderApiService);
  private transferOrderApi = inject(TransferOrderApiService);
  private warehouseApi = inject(WarehouseApiService);
  // private supplierApi = inject(SupplierApiService);
  private inventoryApi = inject(InventoryApiService);

  orderType: OrderType = 'order';

  private _selectedWarehouse = '';
  get selectedWarehouse(): string { return this._selectedWarehouse; }
  set selectedWarehouse(val: string) {
    this._selectedWarehouse = val;
    this.updateWarehouseSourceOptions();
    if (this.orderType === 'transfer' && this.selectedSource === val) {
      this.selectedSource = '';
    }
    this.refreshAllStocks();
  }

  private _selectedSource = '';
  get selectedSource(): string { return this._selectedSource; }
  set selectedSource(val: string) {
    this._selectedSource = val;
    this.refreshAllStocks();
  }

  get selectedSourceName(): string {
    const option = this.warehouseSourceOptions.find(o => o.value === this.selectedSource);
    return option ? option.label : '';
  }

  orderName = '';
  orderNote = '';

  expectedArrival: Date | null = null;
  showSelectFromNeededModal = false;
  showSelectFromInventoryModal = false;
  submitted = false;
  isSubmitting = false;

  get orderTypeOptions(): { label: string; value: OrderType }[] {
    return [
      { label: 'Transfer', value: 'transfer' },
      { label: 'Purchase', value: 'order' }
    ];
  }

  private getOrderTypeLabel(type: InventoryOrderType): string {
    switch (type) {
      case InventoryOrderType.PURCHASE: return 'Purchase';
      case InventoryOrderType.TRANSFER: return 'Transfer';
      default: return type;
    }
  }

  warehouseOptions: SelectOption[] = [];
  // supplierOptions: SelectOption[] = [];
  warehouseSourceOptions: SelectOption[] = [];

  get supplyTypeOptions(): { label: string; value: SupplyType }[] {
    return Object.values(SupplyType).map(type => ({
      label: this.getSupplyTypeLabel(type),
      value: type,
    }));
  }

  private getSupplyTypeLabel(type: SupplyType): string {
    switch (type) {
      case SupplyType.GOOD: return 'Good';
      case SupplyType.SEMI_DAMAGED: return 'Semi Damaged';
      case SupplyType.DAMAGED: return 'Damaged';
      default: return type;
    }
  }

  items: ReceiveItem[] = [];

  ngOnInit(): void {
    this.titleService.setTitle('Create Receiving | Pentacore');
    this.loadOptions();
  }

  loadOptions(): void {
    this.warehouseApi.getAll().subscribe({
      next: (warehouses) => {
        this.warehouseOptions = warehouses.map(w => ({ label: w.name, value: w.id as string }));
        this.updateWarehouseSourceOptions();
      },
      error: () => this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to load warehouses.' })
    });

    /*
    this.supplierApi.getNames().subscribe({
      next: (response) => {
        const names = response.data || [];
        this.supplierOptions = names.map(s => ({ label: s.name, value: s.id }));
      },
      error: () => this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to load suppliers.' })
    });
    */
  }

  updateWarehouseSourceOptions(): void {
    if (!this.selectedWarehouse) {
      this.warehouseSourceOptions = [...this.warehouseOptions];
    } else {
      this.warehouseSourceOptions = this.warehouseOptions.filter(w => w.value !== this.selectedWarehouse);
    }
  }

  /** Returns the stock value in the destination warehouse for the item's current supply type. */
  getDisplayStock(item: ReceiveItem): number {
    const s = item.destinationStock;
    switch (item.supplyType) {
      case SupplyType.SEMI_DAMAGED: return s.semiDamaged;
      case SupplyType.DAMAGED: return s.damaged;
      default: return s.good;
    }
  }

  /** Returns the stock value in the source warehouse for the item's current supply type (Transfer Orders). */
  getSourceStock(item: ReceiveItem): number {
    const s = item.sourceStock;
    switch (item.supplyType) {
      case SupplyType.SEMI_DAMAGED: return s.semiDamaged;
      case SupplyType.DAMAGED: return s.damaged;
      default: return s.good;
    }
  }

  private emptyStock(): StockBreakdown {
    return { good: 0, semiDamaged: 0, damaged: 0, reserved: 0 };
  }

  private toBreakdown(inv: { good: number; semiDamaged: number; damaged: number; reserved: number }): StockBreakdown {
    return { good: inv.good, semiDamaged: inv.semiDamaged, damaged: inv.damaged, reserved: inv.reserved };
  }

  /**
   * Refreshes both destination and source (transfer only) warehouse stocks in a single atomic operation
   * to prevent UI blinking and race conditions.
   */
  refreshAllStocks(): void {
    if (this.items.length === 0) return;

    const warehouseId = this.selectedWarehouse;
    const sourceId = (this.orderType === 'transfer') ? this.selectedSource : '';

    const requests = this.items.map(item => {
      const destReq = warehouseId
        ? this.inventoryApi.get(warehouseId, item.variationId).pipe(
            map(inv => this.toBreakdown(inv)),
            catchError(() => of(this.emptyStock()))
          )
        : of(this.emptyStock());

      const sourceReq = sourceId
        ? this.inventoryApi.get(sourceId, item.variationId).pipe(
            map(inv => this.toBreakdown(inv)),
            catchError(() => of(this.emptyStock()))
          )
        : of(this.emptyStock());

      return forkJoin([destReq, sourceReq]).pipe(
        map(([dest, source]) => ({
          variationId: item.variationId,
          dest,
          source
        }))
      );
    });

    forkJoin(requests).subscribe(results => {
      // Create a brand new array reference only once after all data is fetched
      this.items = this.items.map(item => {
        const res = results.find(r => r.variationId === item.variationId);
        if (res) {
          const sourceForType = this.getStockForType(res.source, item.supplyType);
          return {
            ...item,
            destinationStock: res.dest,
            sourceStock: res.source,
            isDisabled: this.orderType === 'transfer' && sourceForType === 0,
            amount: (this.orderType === 'transfer' && sourceForType < item.amount) ? sourceForType : item.amount
          };
        }
        return item;
      });
    });
  }

  private getStockForType(s: StockBreakdown, type: SupplyType): number {
    switch (type) {
      case SupplyType.SEMI_DAMAGED: return s.semiDamaged;
      case SupplyType.DAMAGED: return s.damaged;
      default: return s.good;
    }
  }

  // ── Validation helpers ──────────────────────────────────────

  get isWarehouseInvalid(): boolean {
    return this.submitted && !this.selectedWarehouse;
  }

  get isSourceInvalid(): boolean {
    return this.submitted && this.orderType === 'transfer' && !this.selectedSource;
  }

  get isNameInvalid(): boolean {
    return this.submitted && this.orderType === 'order' && !this.orderName.trim();
  }

  get isArrivalInvalid(): boolean {
    return this.submitted && !this.expectedArrival;
  }

  get isItemsEmpty(): boolean {
    return this.submitted && this.items.length === 0;
  }

  isAmountInvalid(item: ReceiveItem): boolean {
    const sourceStock = this.getSourceStock(item);
    return this.submitted && (!item.amount || item.amount <= 0 || (this.orderType === 'transfer' && item.amount > sourceStock));
  }

  get isFormValid(): boolean {
    const isSourceOk = this.orderType === 'transfer' ? !!this.selectedSource : true;
    const isNameOk = this.orderType === 'order' ? !!this.orderName.trim() : true;

    return (
      !!this.selectedWarehouse &&
      isSourceOk &&
      !!this.expectedArrival &&
      isNameOk &&
      this.items.length > 0 &&
      this.items.every(i => i.amount > 0 && (this.orderType !== 'transfer' || i.amount <= this.getSourceStock(i)))
    );
  }

  // ── Actions ─────────────────────────────────────────────────

  setOrderType(type: OrderType): void {
    this.orderType = type;
    this.selectedSource = ''; // Reset source on type change
    this.items = []; // Clear items to re-validate stock for new source type
  }

  onItemChange(item: ReceiveItem): void {
    const sourceStock = this.getSourceStock(item);
    item.isDisabled = (this.orderType === 'transfer' && sourceStock === 0);
    if (this.orderType === 'transfer' && item.amount > sourceStock) {
      item.amount = sourceStock;
    }
  }

  onSelectFromNeeded(): void {
    this.showSelectFromNeededModal = true;
  }

  onChooseItem(): void {
    this.showSelectFromInventoryModal = true;
  }

  onNeededAdded(selected: SupplyItem[]): void {
    const existingIds = new Set(this.items.map(i => i.variationId));
    const newItems: ReceiveItem[] = selected
      .filter(i => !existingIds.has(i.variationId || Number(i.id)))
      .map(i => ({
        variationId: i.variationId || Number(i.id),
        inventoryId: -1,
        productName: i.productName,
        variant: i.variant,
        sku: i.sku,
        amount: 0,
        unit: i.unit,
        supplyType: SupplyType.GOOD,
        isDisabled: false,
        destinationStock: {
          good: i.stockGood ?? i.currentStock ?? 0,
          semiDamaged: i.stockSemiDamaged ?? 0,
          damaged: i.stockDamaged ?? 0,
          reserved: 0,
        },
        sourceStock: this.emptyStock(),
      }));
    this.items = [...this.items, ...newItems];
    this.refreshAllStocks();
  }

  onInventoryAdded(selected: InventoryItem[]): void {
    const existingIds = new Set(this.items.map(i => i.variationId));
    const newItems: ReceiveItem[] = selected
      .filter(i => !existingIds.has(i.variationId || Number(i.id)))
      .map(i => ({
        variationId: i.variationId || Number(i.id),
        inventoryId: i.inventoryId,
        productName: i.productName,
        variant: i.variant,
        sku: i.sku,
        amount: i.orderAmount ?? 0,
        unit: i.unit,
        supplyType: SupplyType.GOOD,
        isDisabled: false,
        destinationStock: {
          good: i.stockGood ?? i.currentStock ?? 0,
          semiDamaged: i.stockSemiDamaged ?? 0,
          damaged: i.stockDamaged ?? 0,
          reserved: 0,
        },
        sourceStock: this.emptyStock(),
      }));
    this.items = [...this.items, ...newItems];
    this.refreshAllStocks();
  }

  removeItem(variationId: number): void {
    this.confirmationService.confirm({
      message: 'Are you sure you want to remove this item?',
      header: 'Remove Item',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, remove',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.items = this.items.filter(i => i.variationId !== variationId);
      },
    });
  }

  onCancel(): void {
    this.navigateToReceiveDetails();
  }

  // eslint-disable-next-line @typescript-eslint/no-empty-function
  onSave(): void {}

  onConfirm(): void {
    this.submitted = true;
    if (!this.isFormValid) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Error',
        detail: 'Please complete all required fields and ensure items are valid.',
      });
      return;
    }

    this.isSubmitting = true;

    const itemsPayload = this.items.map(item => ({
      variationId: item.variationId,
      amount: item.amount,
      supply: item.supplyType,
    }));

    if (this.orderType === 'order') {
      const payload: PurchaseOrderCreateRequest = {
        name: this.orderName,
        warehouseId: this.selectedWarehouse,
        expectedDeliveryDate: this.expectedArrival as Date,
        note: this.orderNote || undefined,
        items: itemsPayload,
      };

      this.purchaseOrderApi.create(payload).subscribe({
        next: (res) => {
          this.isSubmitting = false;
          if (res && res.id) {
            this.router.navigate(['/receiving'], { queryParams: { toast: 'created' } });
          } else {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Invalid response from server.',
            });
          }
        },
        error: (error) => {
          this.isSubmitting = false;
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: error.error?.message || 'Failed to create purchase order.',
          });
        },
      });
    } else {
      const payload: TransferOrderCreateRequest = {
        name: this.orderName || `TR-${Date.now()}`,
        fromWarehouseId: this.selectedSource,
        warehouseId: this.selectedWarehouse,
        expectedDeliveryDate: this.expectedArrival as Date,
        note: this.orderNote || undefined,
        items: itemsPayload,
      };

      this.transferOrderApi.create(payload).subscribe({
        next: (res) => {
          this.isSubmitting = false;
          if (res && res.id) {
            this.router.navigate(['/receiving'], { queryParams: { toast: 'created' } });
          } else {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Invalid response from server.',
            });
          }
        },
        error: (error) => {
          this.isSubmitting = false;
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: error.error?.message || 'Failed to create transfer order.',
          });
        },
      });
    }
  }

  navigateToReceiveDetails(): void {
    this.confirmationService.confirm({
      message: 'Are you sure you want to cancel? All unsaved changes will be lost.',
      header: 'Discard Changes',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, discard',
      rejectLabel: 'Keep editing',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => this.router.navigate(['/receiving']),
    });
  }
}
