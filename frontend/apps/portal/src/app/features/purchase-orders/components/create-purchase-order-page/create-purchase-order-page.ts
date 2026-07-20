import { Title } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { ToastModule } from 'primeng/toast';
import { TextareaModule } from 'primeng/textarea';

import {
  SelectFromNeededModal,
  SupplyItem,
} from '../../../receiving/components/select-from-needed-modal/select-from-needed-modal';
import {
  InventoryItem,
  SelectFromInventoryModal,
} from '../../../receiving/components/select-from-inventory-modal/select-from-inventory-modal';

import { PurchaseRequisitionsApiService } from '../../services/purchase-requisitions-api.service';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { InventoryApiService } from '../../../inventory/services/inventory-api';

import { SupplyType } from '@pentacore/models';
import type { PurchaseRequisitionCreateRequest } from '@pentacore/validators';
import { forkJoin, map, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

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

interface RequisitionItem {
  rowId: string;
  variationId: number;
  productName: string;
  variant: string;
  sku: string;
  amount: number;
  unit: string;
  destinationStock: StockBreakdown;
}

@Component({
  selector: 'app-create-purchase-order-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    SelectModule,
    InputNumberModule,
    ConfirmDialogModule,
    ToastModule,
    TextareaModule,
    SelectFromNeededModal,
    SelectFromInventoryModal,
  ],
  providers: [MessageService],
  templateUrl: './create-purchase-order-page.html',
  styleUrl: './create-purchase-order-page.scss',
})
export class CreatePurchaseOrderPage implements OnInit {
  private titleService = inject(Title);
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

  private apiService = inject(PurchaseRequisitionsApiService);
  private warehouseApi = inject(WarehouseApiService);
  private inventoryApi = inject(InventoryApiService);

  selectedWarehouse = 'all';
  orderNote = '';
  expectedPallets: number | null = null;

  showSelectFromNeededModal = false;
  showSelectFromInventoryModal = false;

  submitted = false;
  isSubmitting = false;

  warehouseOptions: SelectOption[] = [];
  items: RequisitionItem[] = [];

  private nextRowId = 1;

  ngOnInit(): void {
    this.titleService.setTitle('Create Purchase Order | Pentacore');
    this.loadOptions();
  }

  loadOptions(): void {
    this.warehouseApi.getAll().subscribe({
      next: warehouses => {
        this.warehouseOptions = [
          { label: 'All Warehouses', value: 'all' },
          ...warehouses.map(w => ({
            label: w.name,
            value: w.id as string,
          })),
        ];
      },
      error: () =>
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load warehouses.',
        }),
    });
  }

  private createRowId(): string {
    const rowId = String(this.nextRowId);
    this.nextRowId += 1;
    return rowId;
  }

  private emptyStock(): StockBreakdown {
    return { good: 0, semiDamaged: 0, damaged: 0, reserved: 0 };
  }

  private toBreakdown(inv: {
    good: number;
    semiDamaged: number;
    damaged: number;
    reserved: number;
  }): StockBreakdown {
    return {
      good: inv.good,
      semiDamaged: inv.semiDamaged,
      damaged: inv.damaged,
      reserved: inv.reserved,
    };
  }

  // ── Stock helpers ──────────────────────────────────────────────

  getDisplayStock(item: RequisitionItem): number {
    return item.destinationStock.good;
  }

  refreshAllStocks(): void {
    if (this.items.length === 0) return;

    const warehouseId = this.selectedWarehouse === 'all' ? null : this.selectedWarehouse;

    const requests = this.items.map(item =>
      this.inventoryApi.get(warehouseId, item.variationId).pipe(
        map(inv => ({ variationId: item.variationId, stock: this.toBreakdown(inv) })),
        catchError(() => of({ variationId: item.variationId, stock: this.emptyStock() }))
      )
    );

    forkJoin(requests).subscribe(results => {
      this.items = this.items.map(item => {
        const res = results.find(r => r.variationId === item.variationId);
        return res ? { ...item, destinationStock: res.stock } : item;
      });
    });
  }

  onWarehouseChange(): void {
    this.refreshAllStocks();
  }

  // ── Modal actions ──────────────────────────────────────────────

  onSelectFromNeeded(): void {
    this.showSelectFromNeededModal = true;
  }

  onChooseItem(): void {
    this.showSelectFromInventoryModal = true;
  }

  private buildItemKey(variationId: number): string {
    return `${variationId}`;
  }

  private addItemsWithRules(
    selected: readonly (SupplyItem | InventoryItem)[],
    toItem: (source: SupplyItem | InventoryItem) => RequisitionItem
  ): void {
    const existingKeys = new Set(this.items.map(i => this.buildItemKey(i.variationId)));
    const newItems: RequisitionItem[] = [];

    for (const selectedItem of selected) {
      const item = toItem(selectedItem);
      const key = this.buildItemKey(item.variationId);

      if (existingKeys.has(key)) {
        this.messageService.add({
          severity: 'warn',
          summary: 'Duplicate Item',
          detail: `${item.productName} is already in the order.`,
        });
        continue;
      }

      existingKeys.add(key);
      newItems.push(item);
    }

    if (newItems.length > 0) {
      this.items = [...this.items, ...newItems];
      this.refreshAllStocks();
    }
  }

  onNeededAdded(selected: SupplyItem[]): void {
    this.addItemsWithRules(selected, source => {
      const item = source as SupplyItem;
      return {
        rowId: this.createRowId(),
        variationId: item.variationId || Number(item.id),
        productName: item.productName,
        variant: item.variant,
        sku: item.sku,
        amount: item.orderAmount ?? item.amount ?? 0,
        unit: item.unit,
        destinationStock: {
          good: item.stockGood ?? item.currentStock ?? 0,
          semiDamaged: item.stockSemiDamaged ?? 0,
          damaged: item.stockDamaged ?? 0,
          reserved: 0,
        },
      };
    });
  }

  onInventoryAdded(selected: InventoryItem[]): void {
    this.addItemsWithRules(selected, source => {
      const item = source as InventoryItem;
      return {
        rowId: this.createRowId(),
        variationId: item.variationId || Number(item.id),
        productName: item.productName,
        variant: item.variant,
        sku: item.sku,
        amount: item.orderAmount ?? 0,
        unit: item.unit,
        destinationStock: {
          good: item.stockGood ?? item.currentStock ?? 0,
          semiDamaged: item.stockSemiDamaged ?? 0,
          damaged: item.stockDamaged ?? 0,
          reserved: 0,
        },
      };
    });
  }

  removeItem(rowId: string): void {
    this.confirmationService.confirm({
      message: 'Are you sure you want to remove this item?',
      header: 'Remove Item',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, remove',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.items = this.items.filter(item => item.rowId !== rowId);
      },
    });
  }

  // ── Validation helpers ─────────────────────────────────────────

  get isWarehouseInvalid(): boolean {
    return this.submitted && !this.selectedWarehouse;
  }

  get isItemsEmpty(): boolean {
    return this.submitted && this.items.length === 0;
  }

  isAmountInvalid(item: RequisitionItem): boolean {
    return this.submitted && (!item.amount || item.amount <= 0);
  }

  get isFormValid(): boolean {
    return !!this.selectedWarehouse && this.items.length > 0 && this.items.every(i => i.amount > 0);
  }

  // ── Submission ─────────────────────────────────────────────────

  onConfirm(): void {
    this.submitted = true;
    if (!this.isFormValid) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Error',
        detail: 'Please complete all required fields and ensure all requested items have amounts.',
      });
      return;
    }

    this.confirmationService.confirm({
      header: 'Confirm Order',
      message: 'Create this purchase order with the selected warehouse and items?',
      icon: 'pi pi-file-check',
      acceptLabel: 'Create Order',
      rejectLabel: 'Review Again',
      acceptButtonStyleClass: 'p-button-primary',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => this.submitRequisition(),
    });
  }

  navigateToOrders(): void {
    if (this.items.length > 0 || this.orderNote || this.selectedWarehouse) {
      this.confirmationService.confirm({
        message: 'Are you sure you want to cancel? Unsaved inputs will be lost.',
        header: 'Discard Order',
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: 'Yes, cancel',
        rejectLabel: 'Keep editing',
        acceptButtonStyleClass: 'p-button-danger',
        rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
        accept: () => this.router.navigate(['/purchase-orders']),
      });
    } else {
      this.router.navigate(['/purchase-orders']);
    }
  }

  private submitRequisition(): void {
    this.isSubmitting = true;

    const payload: PurchaseRequisitionCreateRequest = {
      warehouseId: this.selectedWarehouse === 'all' ? null : this.selectedWarehouse,
      note: this.orderNote || undefined,
      expectedPallets: this.expectedPallets !== null ? Number(this.expectedPallets) : null,
      items: this.items.map(i => ({
        variationId: i.variationId,
        amount: i.amount,
        supply: SupplyType.GOOD,
      })),
    };

    this.apiService.createRequisition(payload).subscribe({
      next: res => {
        this.isSubmitting = false;
        this.router.navigate(['/purchase-orders', res.id, 'details'], {
          queryParams: { toast: 'requisition-created' },
        });
      },
      error: err => {
        this.isSubmitting = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || 'Failed to create order.',
        });
      },
    });
  }
}
