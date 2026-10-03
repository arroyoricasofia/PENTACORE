import { Title } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { ToastModule } from 'primeng/toast';
import { TextareaModule } from 'primeng/textarea';
import { DatePickerModule } from 'primeng/datepicker';

import {
  InventoryItem,
  SelectFromInventoryModal,
} from '../../../receiving/components/select-from-inventory-modal/select-from-inventory-modal';

import { PurchaseRequisitionsApiService } from '../../services/purchase-requisitions-api.service';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { SupplierApiService } from '../../../suppliers/services/supplier-api';
import { InventoryApiService } from '../../../inventory/services/inventory-api';

import {
  InventoryStatus,
  PurchaseOrderType,
  SupplyType,
} from '@pentacore/models';
import type {
  PurchaseRequisitionCreateRequest,
} from '@pentacore/validators';
import { forkJoin, map, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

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
  price: number;
  unit: string;
  destinationStock: StockBreakdown;
  supplierStocks?: number | null;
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
    DatePickerModule,
    SelectFromInventoryModal,
  ],
  providers: [MessageService],
  templateUrl: './create-purchase-order-page.html',
  styleUrl: './create-purchase-order-page.scss',
})
export class CreatePurchaseOrderPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private cdr = inject(ChangeDetectorRef);

  private apiService = inject(PurchaseRequisitionsApiService);
  private warehouseApi = inject(WarehouseApiService);
  private supplierApi = inject(SupplierApiService);
  private inventoryApi = inject(InventoryApiService);

  readonly PurchaseOrderType = PurchaseOrderType;
  readonly today = new Date();

  selectedWarehouse = '';
  selectedSupplier = '';
  selectedPoType: PurchaseOrderType = PurchaseOrderType.GENERAL_PURCHASE;
  expectedDeliveryDate: Date | null = null;
  orderNote = '';

  showSelectFromNeededModal = false;
  showSelectFromInventoryModal = false;

  submitted = false;
  isSubmitting = false;

  warehouseOptions: SelectOption[] = [];
  supplierOptions: SelectOption[] = [];
  readonly poTypeOptions: SelectOption[] = [
    { label: 'General Purchase', value: PurchaseOrderType.GENERAL_PURCHASE },
    { label: 'Backorder', value: PurchaseOrderType.BACKORDER },
  ];

  items: RequisitionItem[] = [];

  private nextRowId = 1;

  get totalQuantity(): number {
    return this.items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  }

  get grandTotal(): number {
    return this.items.reduce(
      (sum, item) => sum + (Number(item.amount) || 0) * (Number(item.price) || 0),
      0
    );
  }

  ngOnInit(): void {
    this.titleService.setTitle(`Create Purchase Request | ${this.brandThemeService.companyName()}`);
    this.processQueryParams();
  }

  private mapToPurchaseOrderType(rawType: string | undefined | null): PurchaseOrderType {
    if (!rawType) return PurchaseOrderType.GENERAL_PURCHASE;
    const upper = rawType.trim().toUpperCase();
    if (upper === 'BACKORDER' || rawType === PurchaseOrderType.BACKORDER) {
      return PurchaseOrderType.BACKORDER;
    }
    return PurchaseOrderType.GENERAL_PURCHASE;
  }

  loadSuppliers(): void {
    const poType = this.mapToPurchaseOrderType(this.selectedPoType);
    this.supplierApi
      .getAll({ page: 1, include_deleted: false, type: poType })
      .pipe(catchError(() => of({ suppliers: [] })))
      .subscribe(suppliersData => {
        const suppliers = Array.isArray(suppliersData?.suppliers) ? suppliersData.suppliers : [];
        this.supplierOptions = suppliers.map(s => ({
          label: s.name,
          value: s.id,
        }));
        if (this.selectedSupplier && !this.supplierOptions.some(s => s.value === this.selectedSupplier)) {
          this.selectedSupplier = this.supplierOptions[0]?.value || '';
        }
        this.cdr.markForCheck();
      });
  }

  onPoTypeChange(): void {
    this.selectedPoType = this.mapToPurchaseOrderType(this.selectedPoType);
    this.loadSuppliers();
  }

  loadOptions(preselectedSupplierId?: string): void {
    const poType = this.mapToPurchaseOrderType(this.selectedPoType);
    forkJoin({
      warehouses: this.warehouseApi.getAll().pipe(catchError(() => of([]))),
      suppliersData: this.supplierApi
        .getAll({ page: 1, include_deleted: false, type: poType })
        .pipe(catchError(() => of({ suppliers: [] }))),
    }).subscribe(({ warehouses, suppliersData }) => {
      this.warehouseOptions = warehouses
        .filter(w => w.id && w.id !== 'all')
        .map(w => ({
          label: w.name,
          value: w.id as string,
        }));

      const suppliers = Array.isArray(suppliersData?.suppliers) ? suppliersData.suppliers : [];
      this.supplierOptions = suppliers.map(s => ({
        label: s.name,
        value: s.id,
      }));

      if (!this.selectedWarehouse && this.warehouseOptions.length > 0) {
        const bulacan = this.warehouseOptions.find(w => w.label.toLowerCase().includes('bulacan'));
        this.selectedWarehouse = bulacan ? bulacan.value : this.warehouseOptions[0].value;
      }

      // Set supplier AFTER options are populated so PrimeNG can resolve the label.
      // This mirrors the behaviour of onPoTypeChange() → loadSuppliers().
      if (preselectedSupplierId) {
        const found = this.supplierOptions.some(s => s.value === preselectedSupplierId);
        this.selectedSupplier = found ? preselectedSupplierId : (this.supplierOptions[0]?.value || '');
      }

      this.cdr.markForCheck();
    });
  }

  private processQueryParams(): void {
    // Use snapshot for synchronous read — ensures selectedPoType and selectedSupplier
    // are applied BEFORE loadOptions() runs (avoids race with the async Observable).
    const params = this.route.snapshot.queryParams;

    const targetWh = params['warehouse_id'];
    const targetVarId = params['variation_id'] ? Number(params['variation_id']) : null;
    const shortfall = params['shortfall'] ? Number(params['shortfall']) : 1;
    const poType = params['po_type'];
    const targetSupplier = params['supplier_id'];
    const unitPrice = params['unit_price'] ? Number(params['unit_price']) : null;

    if (poType) {
      this.selectedPoType = this.mapToPurchaseOrderType(poType);
    }

    if (targetWh) {
      this.selectedWarehouse = targetWh;
    }

    // Note: selectedSupplier is NOT set here — it is set inside loadOptions() callback
    // AFTER supplierOptions are populated, so PrimeNG can properly resolve the label.

    if (targetVarId && !this.items.some(i => i.variationId === targetVarId)) {
      this.inventoryApi.get(targetWh || null, targetVarId, targetSupplier || null).subscribe({
        next: inv => {
          const invObj = inv as unknown as Record<string, unknown>;
          const variationObj = invObj['variation'] as Record<string, unknown> | undefined;
          const productObj = variationObj?.['product'] as Record<string, unknown> | undefined;
          const resolvedVarId = Number(invObj['variationId'] || invObj['variation_id'] || targetVarId);

          const good = Number(inv.good || 0);
          const semiDamaged = Number(inv.semiDamaged || 0);
          const damaged = Number(inv.damaged || 0);
          const reserved = Number(inv.reserved || 0);
          const available = good + semiDamaged + damaged - reserved;
          const lowStockLevel = Number(inv.lowStockLevel || 0);
          const bufferStock = Number(inv.bufferStock || 0);
          const status = (inv.status as string) || '';

          const isPriorityStatus = [
            InventoryStatus.OUT_OF_STOCK,
            InventoryStatus.CRITICAL,
            InventoryStatus.LOW_STOCK,
            InventoryStatus.BACKORDER,
          ].some(s => s.toLowerCase() === status.toLowerCase() || available <= 0);

          const recommendedQty = isPriorityStatus
            ? Math.max(1, (lowStockLevel + bufferStock) - available)
            : (shortfall > 0 ? shortfall : 1);

          const newItem: RequisitionItem = {
            rowId: this.createRowId(),
            variationId: resolvedVarId,
            productName: String(invObj['productName'] || productObj?.['name'] || 'Inventory Item'),
            variant: String(invObj['variant'] || variationObj?.['name'] || ''),
            sku: String(invObj['sku'] || variationObj?.['sku'] || ''),
            amount: recommendedQty,
            price: unitPrice != null
              ? unitPrice
              : Number(invObj['buyingPrice'] ?? variationObj?.['buyingPrice'] ?? 0),
            unit: String(invObj['unit'] || productObj?.['unit'] || 'pcs'),
            destinationStock: this.toBreakdown(inv),
            supplierStocks: inv.supplierStocks ?? null,
          };
          this.items = [...this.items, newItem];
          this.cdr.markForCheck();
        },
        error: () => {
          // fallback if needed
        },
      });
    }

    // Set PO type first, then let loadOptions fetch the correct supplier list and
    // select the supplier only after options have loaded (so PrimeNG can resolve the label).
    this.loadOptions(targetSupplier || undefined);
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

  getDisplayStock(item: RequisitionItem): number {
    return item.destinationStock.good;
  }

  refreshAllStocks(): void {
    if (this.items.length === 0) return;

    const warehouseId = this.selectedWarehouse || null;
    const supplierId = this.selectedSupplier || null;

    const requests = this.items.map(item =>
      this.inventoryApi.get(warehouseId, item.variationId, supplierId).pipe(
        map(inv => ({
          variationId: item.variationId,
          stock: this.toBreakdown(inv),
          supplierStocks: inv.supplierStocks ?? null,
        })),
        catchError(() => of({
          variationId: item.variationId,
          stock: this.emptyStock(),
          supplierStocks: null,
        }))
      )
    );

    forkJoin(requests).subscribe(results => {
      this.items = this.items.map(item => {
        const res = results.find(r => r.variationId === item.variationId);
        return res
          ? {
              ...item,
              destinationStock: res.stock,
              supplierStocks: res.supplierStocks,
            }
          : item;
      });
    });
  }

  onWarehouseChange(): void {
    this.refreshAllStocks();
  }

  onChooseItem(): void {
    this.showSelectFromInventoryModal = true;
  }

  get existingVariationIds(): number[] {
    return this.items.map(i => i.variationId);
  }

  private buildItemKey(variationId: number): string {
    return `${variationId}`;
  }

  private addItemsWithRules(
    selected: readonly InventoryItem[],
    toItem: (source: InventoryItem) => RequisitionItem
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

  onInventoryAdded(selected: InventoryItem[]): void {
    this.addItemsWithRules(selected, source => {
      const item = source as InventoryItem;
      const raw = source as unknown as Record<string, unknown>;
      return {
        rowId: this.createRowId(),
        variationId: item.variationId || Number(item.id),
        productName: item.productName,
        variant: item.variant,
        sku: item.sku,
        amount: item.orderAmount ?? 0,
        price: Number(raw['buyingPrice'] ?? 0),
        unit: item.unit,
        destinationStock: {
          good: item.stockGood ?? item.currentStock ?? 0,
          semiDamaged: item.stockSemiDamaged ?? 0,
          damaged: item.stockDamaged ?? 0,
          reserved: 0,
        },
        supplierStocks: item.supplierStock ?? null,
      };
    });

    // If a supplier is already selected, fetch their negotiated prices and apply them
    if (this.selectedSupplier) {
      const supplierId = this.selectedSupplier;
      const varIds = selected.map(s => s.variationId || Number(s.id));
      varIds.forEach(varId => {
        this.supplierApi.getSupplierStocks(varId).subscribe({
          next: ({ commitments }) => {
            const match = commitments.find(
              c => c.supplier.id === supplierId && c.price != null
            );
            if (match && match.price != null) {
              this.items = this.items.map(i =>
                i.variationId === varId ? { ...i, price: match.price! } : i
              );
              this.cdr.markForCheck();
            }
          },
        });
      });
    }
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

  get isWarehouseInvalid(): boolean {
    return this.submitted && !this.selectedWarehouse;
  }

  get isDateInvalid(): boolean {
    return this.submitted && !this.expectedDeliveryDate;
  }

  get isItemsEmpty(): boolean {
    return this.submitted && this.items.length === 0;
  }

  isItemDisabled(item: RequisitionItem): boolean {
    if (this.selectedPoType !== PurchaseOrderType.BACKORDER) return false;
    return item.supplierStocks === null || item.supplierStocks === undefined || item.supplierStocks <= 0;
  }

  isAmountInvalid(item: RequisitionItem): boolean {
    if (this.selectedPoType === PurchaseOrderType.BACKORDER && this.isItemDisabled(item)) {
      return true;
    }

    const baseInvalid = !item.amount || item.amount <= 0;
    if (baseInvalid) return this.submitted;

    if (this.selectedPoType === PurchaseOrderType.BACKORDER) {
      const limit = item.supplierStocks ?? 0;
      if (item.amount > limit) {
        return true;
      }
    }
    return false;
  }

  isPriceInvalid(item: RequisitionItem): boolean {
    return this.submitted && (item.price === null || item.price === undefined || item.price <= 0);
  }

  get isFormValid(): boolean {
    const isBackorder = this.selectedPoType === PurchaseOrderType.BACKORDER;

    return (
      !!this.selectedWarehouse &&
      !!this.expectedDeliveryDate &&
      this.items.length > 0 &&
      this.items.every(i => {
        if (isBackorder && this.isItemDisabled(i)) return false;
        if (!i.amount || i.amount <= 0) return false;
        if (isBackorder && i.amount > (i.supplierStocks ?? 0)) return false;
        if (i.price === null || i.price === undefined || i.price <= 0) return false;
        return true;
      })
    );
  }

  onConfirm(): void {
    this.submitted = true;
    if (!this.isFormValid) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Error',
        detail: 'Please complete all required fields and ensure all requested items have valid quantities and prices.',
      });
      return;
    }

    this.confirmationService.confirm({
      header: 'Confirm Request',
      message: 'Create this purchase request with the selected warehouse and items?',
      icon: 'pi pi-file-check',
      acceptLabel: 'Create Request',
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
        header: 'Discard Changes',
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: 'Yes, cancel',
        rejectLabel: 'Keep editing',
        acceptButtonStyleClass: 'p-button-danger',
        rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
        accept: () => {
          this.router.navigate(['/purchase-orders']);
        },
      });
    } else {
      this.router.navigate(['/purchase-orders']);
    }
  }

  private submitRequisition(): void {
    this.isSubmitting = true;

    const payload: PurchaseRequisitionCreateRequest = {
      warehouseId: this.selectedWarehouse || null,
      supplierId: this.selectedSupplier || null,
      type: this.selectedPoType,
      expectedDeliveryDate: this.expectedDeliveryDate ? (this.expectedDeliveryDate as unknown as Date) : null,
      note: this.orderNote || undefined,
      expectedPallets: null,
      items: this.items.map(i => ({
        variationId: i.variationId,
        amount: i.amount,
        price: Number(i.price) || 0,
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
          detail: err?.error?.message || 'Failed to create request.',
        });
      },
    });
  }
}
