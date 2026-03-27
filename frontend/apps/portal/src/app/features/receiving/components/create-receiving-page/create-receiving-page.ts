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
import { SupplierApiService } from '../../../suppliers/services/supplier-api';
import { InventoryApiService } from '../../../inventory/services/inventory-api';

import { InventoryOrderType, SupplyType } from '@pentacore/models';
import { PurchaseOrderCreateRequest, TransferOrderCreateRequest } from '@pentacore/validators';
import { forkJoin, map } from 'rxjs';

export type OrderType = 'order' | 'transfer';

interface SelectOption {
  label: string;
  value: string;
}

interface ReceiveItem {
  variationId: number;
  inventoryId: number;
  productName: string;
  variant: string;
  sku: string;
  amount: number;
  unit: string;
  currentSupply: number;
  warehouseSupply: number;
  supplyType: SupplyType;
  isDisabled: boolean;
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
  private supplierApi = inject(SupplierApiService);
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
    this.refreshStockLevels();
  }

  private _selectedSource = '';
  get selectedSource(): string { return this._selectedSource; }
  set selectedSource(val: string) {
    this._selectedSource = val;
    this.refreshStockLevels();
  }

  orderName = '';
  orderNote = '';

  expectedArrival: Date | null = null;
  showSelectFromNeededModal = false;
  showSelectFromInventoryModal = false;
  submitted = false;
  isSubmitting = false;

  /**
   * Maps InventoryOrderType enum values to display labels.
   * NOTE: No shared pipe exists in `shared/pipes/` for this mapping.
   * The InventoryOrderType enum returns raw slugs ('purchase', 'transfer').
   * This remains a local UI concern until a shared pipe is introduced.
   */
  get orderTypeOptions(): { label: string; value: OrderType }[] {
    return Object.values(InventoryOrderType).map(type => ({
      label: this.getOrderTypeLabel(type),
      value: type === InventoryOrderType.PURCHASE ? 'order' : 'transfer',
    }));
  }

  private getOrderTypeLabel(type: InventoryOrderType): string {
    switch (type) {
      case InventoryOrderType.PURCHASE: return 'Purchase';
      case InventoryOrderType.TRANSFER: return 'Transfer';
      default: return type;
    }
  }

  warehouseOptions: SelectOption[] = [];
  supplierOptions: SelectOption[] = [];
  warehouseSourceOptions: SelectOption[] = [];

  /**
   * Maps SupplyType enum values to display labels.
   * NOTE: No shared pipe exists in `shared/pipes/` for this mapping.
   * The SupplyType enum returns raw slugs ('good', 'semi damaged', 'damaged').
   * This remains a local UI concern until a shared pipe is introduced.
   */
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

    this.supplierApi.getNames().subscribe({
      next: (response) => {
        const names = response.data || [];
        this.supplierOptions = names.map(s => ({ label: s.name, value: s.id }));
      },
      error: () => this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to load suppliers.' })
    });
  }

  updateWarehouseSourceOptions(): void {
    if (!this.selectedWarehouse) {
      this.warehouseSourceOptions = [...this.warehouseOptions];
    } else {
      this.warehouseSourceOptions = this.warehouseOptions.filter(w => w.value !== this.selectedWarehouse);
    }
  }

  /**
   * Computes available stock as: good + semiDamaged + damaged - reserved.
   *
   * This is a UI-only display aggregation of raw DTO fields because the
   * Inventory DTO (packages/models/src/Dtos/inventory/inventory.dto.ts)
   * does not expose a pre-computed available total. The four individual
   * numeric fields — good, semiDamaged, damaged, reserved — are summed
   * here purely for display; no business logic is added beyond what the
   * backend already provides.
   */
  private computeAvailableStock(inv: { good: number; semiDamaged: number; damaged: number; reserved: number }): number {
    return inv.good + inv.semiDamaged + inv.damaged - inv.reserved;
  }

  refreshStockLevels(): void {
    if (this.orderType === 'transfer' && this.selectedSource && this.items.length > 0) {
      const requests = this.items.map(item =>
        this.inventoryApi.get(this.selectedSource, item.inventoryId).pipe(
          map(inv => ({
            inventoryId: item.inventoryId,
            available: this.computeAvailableStock(inv)
          }))
        )
      );

      forkJoin(requests).subscribe(results => {
        this.items = this.items.map(item => {
          const res = results.find(r => r.inventoryId === item.inventoryId);
          if (res) {
            return {
              ...item,
              warehouseSupply: res.available,
              isDisabled: res.available === 0,
              amount: res.available < item.amount ? res.available : item.amount
            };
          }
          return item;
        });
      });
    }
  }

  // ── Validation helpers ──────────────────────────────────────

  get isWarehouseInvalid(): boolean {
    return this.submitted && !this.selectedWarehouse;
  }

  get isSourceInvalid(): boolean {
    return this.submitted && !this.selectedSource;
  }

  get isNameInvalid(): boolean {
    return this.submitted && !this.orderName.trim();
  }

  get isArrivalInvalid(): boolean {
    return this.submitted && !this.expectedArrival;
  }

  get isItemsEmpty(): boolean {
    return this.submitted && this.items.length === 0;
  }

  isAmountInvalid(item: ReceiveItem): boolean {
    return this.submitted && (!item.amount || item.amount <= 0 || (this.orderType === 'transfer' && item.amount > item.warehouseSupply));
  }

  get isFormValid(): boolean {
    return (
      !!this.selectedWarehouse &&
      !!this.selectedSource &&
      !!this.expectedArrival &&
      !!this.orderName.trim() &&
      this.items.length > 0 &&
      this.items.every(i => i.amount > 0 && (this.orderType !== 'transfer' || i.amount <= i.warehouseSupply))
    );
  }

  // ── Actions ─────────────────────────────────────────────────

  setOrderType(type: OrderType): void {
    this.orderType = type;
    this.selectedSource = ''; // Reset source on type change
    this.items = []; // Clear items to re-validate stock for new source type
  }

  // eslint-disable-next-line @typescript-eslint/no-empty-function
  onAmountChange(): void {}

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
        inventoryId: -1, // Not used for needed items (placeholder as needed items don't have stock records yet)
        productName: i.productName,
        variant: i.variant,
        sku: i.sku,
        amount: 0,
        unit: i.unit,
        currentSupply: i.currentStock,
        warehouseSupply: i.currentStock,
        supplyType: SupplyType.GOOD,
        isDisabled: false,
      }));
    this.items = [...this.items, ...newItems];
    this.refreshStockLevels();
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
        currentSupply: i.currentStock,
        warehouseSupply: i.currentStock,
        supplyType: SupplyType.GOOD,
        isDisabled: false,
      }));
    this.items = [...this.items, ...newItems];
    this.refreshStockLevels();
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
        supplierId: this.selectedSource,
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
        name: this.orderName,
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
