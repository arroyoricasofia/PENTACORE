import { Title } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DatePickerModule } from 'primeng/datepicker';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SkeletonModule } from 'primeng/skeleton';
import { ToastModule } from 'primeng/toast';
import { AuthService } from '../../../../core/services/auth-service';

import { PurchaseRequisitionsApiService } from '../../services/purchase-requisitions-api.service';
import { PurchaseOrderApiService } from '../../../receiving/services/purchase-order-api';
import { InventoryApiService } from '../../../inventory/services/inventory-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { SupplierApiService } from '../../../suppliers/services/supplier-api';

import { PurchaseRequisitionStatus, SupplyType, PermissionAction, PurchaseOrderType, PurchaseRequisition, PurchaseOrder } from '@pentacore/models';
import type { PurchaseOrderCreateRequest } from '@pentacore/validators';
import { finalize, forkJoin, map, of, timeout } from 'rxjs';
import { catchError, take } from 'rxjs/operators';
import { SelectModule } from 'primeng/select';
import { CheckboxModule } from 'primeng/checkbox';
import {
  InventoryItem,
  SelectFromInventoryModal,
} from '../../../receiving/components/select-from-inventory-modal/select-from-inventory-modal';

import { InventoryOrderApiService } from '../../../receiving/services/inventory-order-api';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

interface StockBreakdown {
  good: number;
  semiDamaged: number;
  damaged: number;
  reserved: number;
}

interface ConfirmItem {
  readonly rowId: string;
  readonly variationId: number;
  readonly productName: string;
  readonly variant: string;
  readonly sku: string;
  readonly requestedAmount: number;
  amount: number;
  price: number;
  readonly unit: string;
  destinationStock: StockBreakdown;
}

@Component({
  selector: 'app-purchase-order-confirm-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    CheckboxModule,
    ConfirmDialogModule,
    DatePickerModule,
    InputNumberModule,
    InputTextModule,
    SkeletonModule,
    ToastModule,
    SelectModule,
    SelectFromInventoryModal,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './purchase-order-confirm-page.html',
  styleUrl: './purchase-order-confirm-page.scss',
})
export class PurchaseOrderConfirmPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private cdr = inject(ChangeDetectorRef);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

  private prApi = inject(PurchaseRequisitionsApiService);
  private poApi = inject(PurchaseOrderApiService);
  private inventoryApi = inject(InventoryApiService);
  private warehouseApi = inject(WarehouseApiService);
  private inventoryOrderApi = inject(InventoryOrderApiService);
  private supplierApi = inject(SupplierApiService);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;
  readonly PurchaseOrderType = PurchaseOrderType;
  readonly Math = Math;
  readonly today = new Date();

  requisitionId: string | null = null;
  requisition: PurchaseRequisition | null = null;

  proformaInvoiceNumber = '';
  expectedArrivalDate: Date | null = null;
  expectedPallets: number | null = null;
  selectedFile: File | null = null;
  selectedFileName: string | null = null;
  selectedWarehouseId: string | null = null;
  warehouseOptions: { label: string; value: string }[] = [];
  items: ConfirmItem[] = [];
  showSelectFromInventoryModal = false;

  isLoading = false;
  isSubmitting = false;
  submitted = false;
  loadError: string | null = null;
  private nextRowId = 1;

  // ── Mark as paid state ────────────────────────────────────
  markAsPaid   = false;
  useCredit    = false;
  creditAmountToUse: number | null = null;
  supplierCredit    = 0;
  isMarkingPaid     = false;
  isConfirmed       = false;

  get totalUnits(): number {
    return this.items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  }

  get grandTotal(): number {
    return this.items.reduce(
      (sum, item) => sum + (Number(item.amount) || 0) * (Number(item.price) || 0),
      0
    );
  }

  get remainingBalance(): number {
    const deduction = this.useCredit ? (Number(this.creditAmountToUse) || 0) : 0;
    return Math.max(0, this.grandTotal - deduction);
  }

  toggleMarkAsPaid(): void {
    this.onMarkAsPaidChange(!this.markAsPaid);
  }

  toggleUseCredit(): void {
    this.onUseCreditChange(!this.useCredit);
  }

  onMarkAsPaidChange(checked: boolean): void {
    this.markAsPaid = checked;
    if (!checked) {
      this.useCredit = false;
      this.creditAmountToUse = null;
    }
    this.cdr.detectChanges();
  }

  onUseCreditChange(checked: boolean): void {
    this.useCredit = checked;
    this.creditAmountToUse = checked ? Math.min(this.supplierCredit, this.grandTotal) : null;
    this.cdr.detectChanges();
  }

  ngOnInit(): void {
    this.titleService.setTitle(`Confirm Purchase Request | ${this.brandThemeService.companyName()}`);
    this.requisitionId = this.route.snapshot.paramMap.get('id');
    this.loadWarehouses();
    if (this.requisitionId) {
      this.loadRequisition(this.requisitionId);
    }
  }

  loadWarehouses(): void {
    this.warehouseApi
      .getAll()
      .pipe(take(1))
      .subscribe(warehouses => {
        this.warehouseOptions = warehouses.map(w => ({
          label: w.name,
          value: w.id as string,
        }));
        this.cdr.detectChanges();
      });
  }

  // ── Data loading ───────────────────────────────────────────────

  loadRequisition(id: string): void {
    this.loadError = null;
    this.isLoading = true;
    this.cdr.detectChanges();

    this.prApi
      .getRequisition(id)
      .pipe(
        timeout(15000),
        finalize(() => {
          this.isLoading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: requisition => {
          this.requisition = requisition;
          this.selectedWarehouseId = requisition.warehouseId;
          this.expectedPallets = requisition.expectedPallets ?? null;
          this.expectedArrivalDate = requisition.expectedDeliveryDate
            ? new Date(requisition.expectedDeliveryDate)
            : null;

          if (this.requisition.status !== PurchaseRequisitionStatus.PENDING) {
            this.loadError = 'This requisition has already been processed.';
            this.requisition = null;
            this.cdr.detectChanges();
            return;
          }

          this.mapItems();
          this.refreshAllStocks();

          // Load supplier credit if we have a supplier
          const supplierId = requisition.supplierId || requisition.supplier?.id;
          if (supplierId) {
            this.supplierApi.get(supplierId).subscribe({
              next: s => {
                this.supplierCredit = Number(s?.credit) || 0;
                if (this.useCredit) {
                  this.creditAmountToUse = Math.min(this.supplierCredit, this.grandTotal);
                }
                this.cdr.detectChanges();
              },
              error: () => { /* non-fatal */ },
            });
          }

          // Auto-fill reference for Backorders & Restocks if empty
          if (!this.isGeneralPurchase && !this.proformaInvoiceNumber.trim()) {
            this.proformaInvoiceNumber = this.getDefaultReferenceName();
          }

          this.cdr.detectChanges();
        },
        error: err => {
          const detail =
            err?.name === 'TimeoutError'
              ? 'The request timed out.'
              : 'Failed to load requisition details.';
          this.requisition = null;
          this.loadError = detail;
          this.messageService.add({ severity: 'error', summary: 'Error', detail });
          this.cdr.detectChanges();
        },
      });
  }

  private mapItems(): void {
    if (!this.requisition?.items) {
      this.items = [];
      return;
    }

    this.items = this.requisition.items.map(item => ({
      rowId: this.createRowId(),
      variationId: item.variationId,
      productName: item.variation?.product?.name || 'Unknown Product',
      variant: item.variation?.name || item.variation?.sku || 'Unknown Variant',
      sku: item.variation?.sku || 'N/A',
      requestedAmount: item.amount,
      amount: item.amount,
      price: Number(item.price) || 0,
      unit: item.variation?.product?.measurement || 'pcs',
      destinationStock: { good: 0, semiDamaged: 0, damaged: 0, reserved: 0 },
    }));
  }

  private createRowId(): string {
    const rowId = String(this.nextRowId);
    this.nextRowId += 1;
    return rowId;
  }

  private buildItemKey(variationId: number): string {
    return `${variationId}`;
  }

  onChooseItem(): void {
    this.showSelectFromInventoryModal = true;
  }

  onInventoryAdded(selected: InventoryItem[]): void {
    this.addItemsWithRules(selected, item => {
      return {
        rowId: this.createRowId(),
        variationId: item.variationId || Number(item.id),
        productName: item.productName,
        variant: item.variant,
        sku: item.sku,
        requestedAmount: 0,
        amount: item.orderAmount ?? item.amount ?? 0,
        price: 0,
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
  }

  private addItemsWithRules(
    selected: readonly InventoryItem[],
    toItem: (source: InventoryItem) => ConfirmItem
  ): void {
    const existingKeys = new Set(this.items.map(item => this.buildItemKey(item.variationId)));
    const newItems: ConfirmItem[] = [];

    for (const selectedItem of selected) {
      const item = toItem(selectedItem);
      const key = this.buildItemKey(item.variationId);

      if (existingKeys.has(key)) {
        this.messageService.add({
          severity: 'warn',
          summary: 'Duplicate Item',
          detail: `${item.productName} is already in the order list.`,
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

  removeItem(rowId: string): void {
    this.confirmationService.confirm({
      message: 'Remove this item from the purchase order?',
      header: 'Remove Item',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Remove',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.items = this.items.filter(item => item.rowId !== rowId);
      },
    });
  }

  // ── Stock helpers ──────────────────────────────────────────────

  private emptyStock(): StockBreakdown {
    return { good: 0, semiDamaged: 0, damaged: 0, reserved: 0 };
  }

  refreshAllStocks(): void {
    if (!this.selectedWarehouseId || this.items.length === 0) {
      this.items = this.items.map(i => ({ ...i, destinationStock: this.emptyStock() }));
      return;
    }

    const warehouseId = this.selectedWarehouseId;
    const supplierId = this.requisition?.type === PurchaseOrderType.BACKORDER ? this.requisition.supplierId : null;

    const requests = this.items.map(item =>
      this.inventoryApi.get(warehouseId, item.variationId, supplierId).pipe(
        map(inv => ({
          variationId: item.variationId,
          stock: {
            good: inv.good,
            semiDamaged: inv.semiDamaged,
            damaged: inv.damaged,
            reserved: inv.reserved,
          } as StockBreakdown,
          supplierStocks: inv.supplierStocks ?? null,
        })),
        catchError(() => of({ variationId: item.variationId, stock: this.emptyStock(), supplierStocks: null }))
      )
    );

    forkJoin(requests).subscribe(results => {
      this.items = this.items.map(item => {
        const res = results.find(r => r.variationId === item.variationId);
        return res ? { ...item, destinationStock: res.stock, supplierStocks: res.supplierStocks } : item;
      });
      this.cdr.detectChanges();
    });
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.selectedFile = input.files[0];
      this.selectedFileName = this.selectedFile.name;
    }
  }

  removeSelectedFile(): void {
    this.selectedFile = null;
    this.selectedFileName = null;
  }

  getSupplierName(): string {
    return (
      this.requisition?.supplier?.name ||
      this.requisition?.purchaseOrder?.supplier?.name ||
      'N/A'
    );
  }

  getExpectedDeliveryDate(): string {
    if (!this.requisition?.expectedDeliveryDate) return 'Not Specified';
    const d = new Date(this.requisition.expectedDeliveryDate);
    return isNaN(d.getTime())
      ? this.requisition.expectedDeliveryDate
      : d.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' });
  }

  getPoTypeLabel(): string {
    const raw = this.requisition?.type || '';
    switch (raw.toUpperCase()) {
      case 'BACKORDER':
        return 'Backorder';
      case 'RESTOCK':
        return 'Restock';
      case 'GENERAL':
        return 'General Purchase';
      default:
        return raw ? raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase() : 'N/A';
    }
  }

  getStatusLabel(status: string): string {
    switch (status) {
      case PurchaseRequisitionStatus.PENDING:
        return 'Pending';
      case PurchaseRequisitionStatus.COMPLETED:
        return 'Completed';
      default:
        return status ? status.charAt(0).toUpperCase() + status.slice(1).toLowerCase() : status;
    }
  }

  // ── Validation ─────────────────────────────────────────────────

  get isGeneralPurchase(): boolean {
    return this.requisition?.type === PurchaseOrderType.GENERAL_PURCHASE;
  }

  getDefaultReferenceName(): string {
    if (!this.requisition?.name) {
      return `PO-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`;
    }
    return this.requisition.name.replace(/^PR-?/i, 'PO-');
  }

  get isProformaInvalid(): boolean {
    return this.submitted && this.isGeneralPurchase && !this.proformaInvoiceNumber.trim();
  }

  get isDateInvalid(): boolean {
    return this.submitted && !this.expectedArrivalDate;
  }

  get isWarehouseInvalid(): boolean {
    return this.submitted && !this.selectedWarehouseId;
  }

  isAmountInvalid(item: ConfirmItem): boolean {
    return this.submitted && (!item.amount || item.amount <= 0);
  }

  isPriceInvalid(item: ConfirmItem): boolean {
    return this.submitted && (item.price === null || item.price === undefined || item.price <= 0);
  }

  get isFormValid(): boolean {
    const isProformaValid = !this.isGeneralPurchase || !!this.proformaInvoiceNumber.trim();
    return (
      isProformaValid &&
      !!this.expectedArrivalDate &&
      !!this.selectedWarehouseId &&
      this.items.length > 0 &&
      this.items.every(i => i.amount > 0 && i.price !== null && i.price !== undefined && i.price > 0)
    );
  }

  // ── Submission ─────────────────────────────────────────────────

  onConfirm(): void {
    this.submitted = true;
    if (!this.isFormValid || !this.requisition) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Error',
        detail: 'Please complete all required fields.',
      });
      return;
    }

    this.confirmationService.confirm({
      message:
        'This will confirm the Purchase Request and generate the official Purchase Order. Continue?',
      header: 'Confirm Conversion',
      icon: 'pi pi-check-circle',
      acceptLabel: 'Confirm',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-primary',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => this.submitConversion(),
    });
  }

  private handleSuccess(orderName: string, po?: PurchaseOrder): void {
    this.isSubmitting = false;
    this.isMarkingPaid = false;
    this.isConfirmed = true;

    const finalName = po?.inventoryOrder?.name || orderName || 'Purchase Order';
    const formattedTotal = this.grandTotal.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

    let detailMessage = '';
    if (this.markAsPaid) {
      if (this.useCredit && this.creditAmountToUse && this.creditAmountToUse > 0) {
        const formattedCredit = this.creditAmountToUse.toLocaleString('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });
        const directPay = Math.max(0, this.grandTotal - this.creditAmountToUse).toLocaleString(
          'en-US',
          { minimumFractionDigits: 2, maximumFractionDigits: 2 }
        );
        detailMessage = `Order ${finalName} confirmed and marked as paid for ₱${formattedTotal} (₱${formattedCredit} credits, ₱${directPay} direct payment).`;
      } else {
        detailMessage = `Order ${finalName} confirmed and marked as paid for ₱${formattedTotal}.`;
      }
    } else {
      const prName = this.requisition?.name ? `Purchase Request ${this.requisition.name}` : 'Purchase request';
      detailMessage = `${prName} confirmed. Order ${finalName} created successfully (Total: ₱${formattedTotal}).`;
    }

    this.messageService.add({
      severity: 'success',
      summary: 'Transaction Confirmed',
      detail: detailMessage,
      life: 5000,
    });

    this.cdr.detectChanges();

    setTimeout(() => {
      this.router.navigate(['/purchase-orders'], {
        queryParams: { toast: 'purchase-order-created' },
      });
    }, 1200);
  }

  private submitConversion(): void {
    if (!this.requisition || !this.expectedArrivalDate) return;

    this.isSubmitting = true;

    const doMarkPaid = (poId: number, orderName: string, createdPo?: PurchaseOrder) => {
      if (!this.markAsPaid) {
        this.handleSuccess(orderName, createdPo);
        return;
      }
      this.isMarkingPaid = true;
      this.poApi
        .markAsPaid(poId, {
          credit_amount: this.useCredit && this.creditAmountToUse ? this.creditAmountToUse : undefined,
        })
        .subscribe({
          next: updatedPo => {
            this.handleSuccess(orderName, updatedPo ?? createdPo);
          },
          error: () => {
            this.isSubmitting = false;
            this.isMarkingPaid = false;
            this.messageService.add({
              severity: 'warn',
              summary: 'Order Created',
              detail: `Purchase order ${orderName} was created but could not be marked as paid.`,
              life: 5000,
            });
            this.cdr.detectChanges();
            setTimeout(() => {
              this.router.navigate(['/purchase-orders'], {
                queryParams: { toast: 'purchase-order-created' },
              });
            }, 1500);
          },
        });
    };

    const doCreate = (attachmentFileId: string | null) => {
      const orderName =
        this.proformaInvoiceNumber.trim() ||
        (this.isGeneralPurchase ? '' : this.getDefaultReferenceName());

      const payload: PurchaseOrderCreateRequest = {
        name: orderName,
        warehouseId: this.selectedWarehouseId as string,
        expectedDeliveryDate: this.expectedArrivalDate!,
        purchaseRequisitionId: this.requisition!.id,
        expectedPallets: this.expectedPallets,
        attachmentFileId: attachmentFileId ?? undefined,
        paid: this.markAsPaid,
        creditAmount:
          this.markAsPaid && this.useCredit && this.creditAmountToUse
            ? this.creditAmountToUse
            : undefined,
        items: this.items.map(i => ({
          variationId: i.variationId,
          amount: i.amount,
          supply: SupplyType.GOOD,
        })),
      };

      this.poApi.create(payload).subscribe({
        next: (res: PurchaseOrder | { data: PurchaseOrder }) => {
          try {
            const po = ('data' in res && res.data ? res.data : res) as PurchaseOrder;
            const poId = po?.id;

            // If not requested to mark as paid, or if the order was already marked as paid atomically by backend:
            if (!this.markAsPaid || po?.paid) {
              this.handleSuccess(orderName, po);
              return;
            }

            // Fallback: If markAsPaid is requested but backend did not set paid flag, call markAsPaid
            if (poId) {
              doMarkPaid(Number(poId), orderName, po);
            } else {
              this.handleSuccess(orderName, po);
            }
          } catch {
            this.handleSuccess(orderName);
          }
        },
        error: err => {
          this.isSubmitting = false;
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err?.error?.message || 'Failed to create purchase order.',
          });
          this.cdr.detectChanges();
        },
      });
    };

    if (this.selectedFile) {
      this.inventoryOrderApi.uploadAttachment(this.selectedFile).subscribe({
        next: res => doCreate(res.fileId),
        error: () => doCreate(null),
      });
    } else {
      doCreate(null);
    }
  }

  // ── Navigation ─────────────────────────────────────────────────

  navigateBack(): void {
    if (this.requisitionId) {
      this.router.navigate(['/purchase-orders', this.requisitionId, 'details']);
    } else {
      this.router.navigate(['/purchase-orders']);
    }
  }

  retryLoad(): void {
    if (this.requisitionId) {
      this.loadRequisition(this.requisitionId);
    }
  }
}
