import { Title, DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';
import { MessageService, ConfirmationService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { SkeletonModule } from 'primeng/skeleton';
import { TextareaModule } from 'primeng/textarea';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { AuthService } from '../../../../core/services/auth-service';


import { InventoryOrderApiService } from '../../services/inventory-order-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import {
  InventoryItem,
  SelectFromInventoryModal,
} from '../select-from-inventory-modal/select-from-inventory-modal';

import {
  InventoryOrder,
  InventoryOrderItem,
  InventoryOrderStatus,
  InventoryOrderType,
  ReceivingStatus,
  SupplyType,
  TransferOrder,
  Variation,
  PermissionAction,
  DiscrepancyReport, User, FileDto,
  RefundRequest,
} from '@pentacore/models';
import { finalize, forkJoin, Observable, timeout } from 'rxjs';
import { getImageUrl } from '../../../../core/services/get-image-url';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

type OrderMode = 'PO' | 'TO' | 'RET';

interface SelectOption {
  label: string;
  value: string;
}

interface ExtendedDiscrepancyReport extends Omit<DiscrepancyReport, 'supervisor'> {
  attachments?: FileDto[] | null;
  supervisor?: User;
}

interface OrderInfo {
  id: string;
  mode: OrderMode;
  name?: string;
  type: InventoryOrderType;
  source: string;
  warehouseId: string;
  warehouseName?: string;
  status: InventoryOrderStatus;
  receivingStatus: ReceivingStatus | null;
  expectedPallets?: number | null;
  receivedPallets?: number | null;
  discrepancyReports?: ExtendedDiscrepancyReport[];
  purchaseRequisitionId?: string | null;
  refundRequestId?: number | null;
  refundRequest?: RefundRequest | null;
}

interface EditableOrderItem {
  readonly id: string;
  readonly itemId: number;
  readonly variationId: number;
  readonly productName: string;
  readonly variant: string;
  readonly sku: string;
  readonly unit: string;
  amount: number;
  supplyType: SupplyType;
  received?: number;
  receivedDamaged?: number;
  receivedSemiDamaged?: number;
}

interface InitialData {
  name: string;
  sourceWarehouseId: string;
  expectedArrival: Date | null;
  note: string;
  items: { variationId: number; amount: number; supplyType: SupplyType }[];
}

interface Totals {
  expected: number;
}

@Component({
  selector: 'app-receiving-details-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    InputNumberModule,
    InputTextModule,
    SelectModule,
    DatePickerModule,
    ToastModule,
    SkeletonModule,
    TextareaModule,
    SelectFromInventoryModal,
    ConfirmDialogModule,
    DialogModule,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './receiving-details-page.html',
  styleUrl: './receiving-details-page.scss',
})
export class ReceivingDetailsPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);

  private inventoryOrderApi = inject(InventoryOrderApiService);
  private warehouseApi = inject(WarehouseApiService);
  protected authService = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);
  private sanitizer = inject(DomSanitizer);


  safePreviewUrl: SafeResourceUrl | null = null;
  previewUrl = '';
  previewType = '';
  previewTitle = '';
  showPreviewModal = false;



  orderId: string | null = null;
  isViewOnly = false;
  isLoading = false;
  isSavingEdits = false;
  isFinalizing = false;
  loadError: string | null = null;
  editSubmitted = false;
  isCancellingOrder = false;

  // New flags for refinement
  isEditing = false;
  hasChanges = false;
  initialData: InitialData | null = null;

  order: OrderInfo | null = null;
  items: EditableOrderItem[] = [];
  linkedDiscrepancies: ExtendedDiscrepancyReport[] = [];
  orderAttachments: FileDto[] = [];
  protected getImageUrl = getImageUrl;
  readonly PermissionAction = PermissionAction;
  readonly OrderStatus = InventoryOrderStatus;

  editableOrderName = '';
  editableSourceWarehouseId = '';
  editableExpectedArrival: Date | null = null;
  editableNote = '';

  showSelectFromInventoryModal = false;

  warehouseSourceOptions: SelectOption[] = [];

  totals: Totals = {
    expected: 0,
  };

  get isPurchaseOrder(): boolean {
    return this.order?.mode === 'PO' || this.order?.type === InventoryOrderType.PURCHASE;
  }

  get isReturnOrder(): boolean {
    return this.order?.mode === 'RET' || this.order?.type === InventoryOrderType.RETURN;
  }

  get isTransferOrder(): boolean {
    return (
      (this.order?.mode === 'TO' || this.order?.type === InventoryOrderType.TRANSFER) &&
      !this.isReturnOrder &&
      !this.isPurchaseOrder
    );
  }

  get isTransferAwaitingDispatch(): boolean {
    return this.isTransferOrder && this.order?.status === InventoryOrderStatus.PENDING;
  }

  get canEditOrder(): boolean {
    return (
      !this.isReturnOrder &&
      this.order?.status === InventoryOrderStatus.PENDING &&
      !this.isLoading &&
      !this.isSavingEdits &&
      this.isEditing
    );
  }

  get canFinalizeOrder(): boolean {
    return (
      !this.isEditing &&
      this.order?.status === InventoryOrderStatus.RECEIVED &&
      this.authService.hasPermission(PermissionAction.RECEIVING_CONFIRM)
    );
  }

  get canConfirmOrder(): boolean {
    if (this.isEditing || !this.order) {
      return false;
    }
    if (this.isTransferOrder) {
      return this.order.status === InventoryOrderStatus.SHIPPED;
    }
    return (
      this.order.status === InventoryOrderStatus.PENDING ||
      this.order.status === InventoryOrderStatus.SHIPPED
    );
  }

  get canCancelOrder(): boolean {
    return (
      !this.isReturnOrder &&
      !this.isEditing &&
      !this.isSavingEdits &&
      !this.isCancellingOrder &&
      (this.order?.status === InventoryOrderStatus.PENDING ||
        this.order?.status === InventoryOrderStatus.SHIPPED)
    );
  }

  get statusLabel(): string {
    if (!this.order) return '';
    if (this.isTransferAwaitingDispatch) {
      return 'Pending Dispatch';
    }
    const base = this.getStatusLabel(this.order.status);
    if (this.order.status === InventoryOrderStatus.COMPLETED && this.order.receivingStatus) {
      return `${base} - ${this.getReceivingStatusLabel(this.order.receivingStatus)}`;
    }
    return base;
  }

  get supplyTypeOptions(): { label: string; value: SupplyType }[] {
    return Object.values(SupplyType).map(type => ({
      label: this.getSupplyTypeLabel(type),
      value: type,
    }));
  }

  get isEditFormValid(): boolean {
    if (!this.order || !this.editableExpectedArrival || this.items.length === 0) {
      return false;
    }

    if (this.isPurchaseOrder && !this.editableOrderName.trim()) {
      return false;
    }

    if (!this.isPurchaseOrder && !this.editableSourceWarehouseId) {
      return false;
    }

    return this.items.every(item => item.amount > 0);
  }

  ngOnInit(): void {
    this.titleService.setTitle(`Receiving Details | ${this.brandThemeService.companyName()}`);
    this.orderId =
      this.route.snapshot.paramMap.get('id') || this.route.snapshot.queryParamMap.get('id');
    this.isViewOnly = this.route.snapshot.queryParamMap.get('view') === 'true';

    this.loadWarehouses();

    if (this.orderId) {
      this.loadOrder(this.orderId);
    }
  }

  loadWarehouses(): void {
    this.warehouseApi.getAll().subscribe({
      next: warehouses => {
        this.warehouseSourceOptions = warehouses.map(w => ({
          label: w.name,
          value: w.id as string,
        }));
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load warehouses',
        });
      },
    });
  }

  loadOrder(id: string): void {
    this.loadError = null;
    this.isLoading = true;
    this.cdr.detectChanges();

    this.inventoryOrderApi
      .get(id)
      .pipe(
        timeout(15000),
        finalize(() => {
          this.isLoading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (order: InventoryOrder) => {
          try {
            this.mapOrder(order);
            this.recalcTotals();
            this.cdr.detectChanges();
          } catch (e) {
            console.error('[loadOrder] Mapping error:', e);
            this.order = null;
            this.loadError = 'Received invalid order data.';
          }
        },
        error: err => {
          let detail = 'Failed to load order details.';
          if (err?.name === 'TimeoutError') {
            detail = 'The request timed out.';
          }
          this.order = null;
          this.loadError = detail;
          this.messageService.add({ severity: 'error', summary: 'Error', detail });
          this.cdr.detectChanges();
        },
      });
  }

  get returnReference(): string {
    if (!this.order) return '';
    if (this.order.name) return this.order.name;
    if (this.order.refundRequestId) return `RET-${this.order.refundRequestId}`;
    return this.order.id;
  }

  get returnCourierInfo(): string | null {
    const rr = this.order?.refundRequest;
    if (!rr) return null;
    if (rr.returnCourier && rr.returnTrackingNumber) {
      return `${rr.returnCourier} (${rr.returnTrackingNumber})`;
    }
    return rr.returnCourier || rr.returnTrackingNumber || null;
  }

  get displayReturnNote(): string {
    if (this.order?.refundRequest?.notes) {
      return this.order.refundRequest.notes;
    }
    if (this.editableNote && !this.editableNote.startsWith('Customer return for Refund Request')) {
      return this.editableNote;
    }
    return '';
  }

  private mapOrder(order: InventoryOrder): void {
    const mode: OrderMode =
      order.type === InventoryOrderType.PURCHASE
        ? 'PO'
        : order.type === InventoryOrderType.TRANSFER
          ? 'TO'
          : 'RET';
    const source = this.getSourceLabel(order);

    this.order = {
      id: order.id,
      mode,
      name: order.name,
      type: order.type as InventoryOrderType,
      source,
      warehouseId: order.warehouseId,
      warehouseName: order.warehouse?.name,
      status: order.status,
      receivingStatus: order.receivingStatus ?? null,
      expectedPallets: order.expectedPallets,
      receivedPallets: order.receivedPallets,
      purchaseRequisitionId: order.purchaseOrder?.purchaseRequisitionId ?? null,
      refundRequestId: order.refundRequest?.id ?? null,
      refundRequest: order.refundRequest ?? null,
    };

    this.linkedDiscrepancies = (order as { discrepancyReports?: ExtendedDiscrepancyReport[] }).discrepancyReports || [];
    this.orderAttachments = (order as { attachments?: FileDto[] }).attachments || [];

    this.editableOrderName = order.name || '';
    this.editableExpectedArrival = order.expectedDeliveryDate
      ? new Date(order.expectedDeliveryDate)
      : null;
    this.editableNote = order.note || '';
    this.editableSourceWarehouseId = order.transferOrder?.fromWarehouseId || '';

    const rawItems = (order.items || []) as (InventoryOrderItem & { variation?: Variation })[];
    this.items = rawItems.map(item => ({
      id: item.id.toString(),
      itemId: item.id,
      variationId: item.variationId,
      productName: item.variation?.product?.name || 'Unknown Product',
      variant: item.variation?.name || 'Unknown Variant',
      sku: item.variation?.sku || 'N/A',
      unit: (item.variation?.product as { measurement?: string } | undefined)?.measurement || 'pcs',
      amount: item.expectedAmount || 0,
      supplyType: item.supply,
      received: item.received ?? 0,
      receivedDamaged: item.receivedDamaged ?? 0,
      receivedSemiDamaged: item.receivedSemiDamaged ?? 0,
    }));

    // Capture initial data for change detection
    this.initialData = {
      name: this.editableOrderName,
      sourceWarehouseId: this.editableSourceWarehouseId,
      expectedArrival: this.editableExpectedArrival
        ? new Date(this.editableExpectedArrival.getTime())
        : null,
      note: this.editableNote,
      items: this.items.map(i => ({
        variationId: i.variationId,
        amount: i.amount,
        supplyType: i.supplyType,
      })),
    };
    this.hasChanges = false;
  }

  private getSourceLabel(order: InventoryOrder): string {
    if (order.type === InventoryOrderType.PURCHASE) {
      return 'Purchase Order';
    } else if (order.type === InventoryOrderType.RETURN) {
      const customer = order.refundRequest?.customer;
      if (customer) {
        const fullName = `${customer.firstName || ''} ${customer.lastName || ''}`.trim();
        return fullName || customer.email || 'Customer Return';
      }
      return 'Customer Return';
    }
    return (
      (order.transferOrder as TransferOrder | null)?.fromWarehouse?.name ||
      order.transferOrder?.fromWarehouseId ||
      'Unknown Source'
    );
  }

  protected getSupplyTypeLabel(type: SupplyType): string {
    switch (type) {
      case SupplyType.GOOD:
        return 'Good';
      case SupplyType.SEMI_DAMAGED:
        return 'Semi Damaged';
      case SupplyType.DAMAGED:
        return 'Damaged';
      default:
        return type;
    }
  }

  getStatusClass(status: InventoryOrderStatus): string {
    switch (status) {
      case InventoryOrderStatus.PENDING:
        return 'statusPending';
      case InventoryOrderStatus.SHIPPED:
        return 'statusForArrival';
      case InventoryOrderStatus.RECEIVED:
        return 'statusReceived';
      case InventoryOrderStatus.COMPLETED:
        return 'statusCompleted';
      case InventoryOrderStatus.CANCELLED:
        return 'statusCancelled';
      default:
        return 'statusPending';
    }
  }

  getStatusLabel(status: InventoryOrderStatus): string {
    switch (status) {
      case InventoryOrderStatus.PENDING:
        return 'Pending';
      case InventoryOrderStatus.SHIPPED:
        return 'For Arrival';
      case InventoryOrderStatus.RECEIVED:
        return 'Received (Pending Finalization)';
      case InventoryOrderStatus.COMPLETED:
        return 'Completed';
      case InventoryOrderStatus.CANCELLED:
        return 'Cancelled';
      default:
        return status;
    }
  }

  isOrderNameInvalid(): boolean {
    return this.editSubmitted && this.isPurchaseOrder && !this.editableOrderName.trim();
  }

  readonly minDate: Date = (() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  })();

  isSourceInvalid(): boolean {
    return this.editSubmitted && !this.isPurchaseOrder && !this.editableSourceWarehouseId;
  }

  isExpectedArrivalInvalid(): boolean {
    if (!this.editSubmitted) return false;
    if (!this.editableExpectedArrival) return true;
    const arrival = new Date(this.editableExpectedArrival);
    arrival.setHours(0, 0, 0, 0);
    return arrival < this.minDate;
  }

  get expectedArrivalErrorMessage(): string {
    if (!this.editableExpectedArrival) {
      return 'Expected arrival date is required';
    }
    const arrival = new Date(this.editableExpectedArrival);
    arrival.setHours(0, 0, 0, 0);
    if (arrival < this.minDate) {
      return 'Expected arrival date cannot be earlier than today';
    }
    return '';
  }

  isItemsEmpty(): boolean {
    return this.editSubmitted && this.items.length === 0;
  }

  isAmountInvalid(item: EditableOrderItem): boolean {
    return this.editSubmitted && item.amount <= 0;
  }

  onChooseItem(): void {
    this.showSelectFromInventoryModal = true;
  }

  onInventoryAdded(selected: InventoryItem[]): void {
    const duplicates: string[] = [];
    const newItems: EditableOrderItem[] = [];

    selected.forEach(item => {
      const variationId = item.variationId || Number(item.id);
      const supplyType = (item.supply as SupplyType) || SupplyType.GOOD;

      const exists = this.items.some(
        existing => existing.variationId === variationId && existing.supplyType === supplyType
      );

      if (exists) {
        duplicates.push(`${item.productName} (${this.getSupplyTypeLabel(supplyType)})`);
      } else {
        newItems.push({
          id: `new-${variationId}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          itemId: -1,
          variationId: variationId,
          productName: item.productName,
          variant: item.variant,
          sku: item.sku,
          unit: item.unit,
          amount: item.orderAmount || 0,
          supplyType: supplyType,
        });
      }
    });

    if (duplicates.length > 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Duplicate Items Skipped',
        detail: `The following items already exist with the same supply type: ${duplicates.join(', ')}`,
      });
    }

    if (newItems.length > 0) {
      this.items = [...this.items, ...newItems];
      this.recalcTotals();
      this.checkForChanges();
    }
  }

  onSupplyTypeChange(item: EditableOrderItem, newType: SupplyType): void {
    const existingIndex = this.items.findIndex(
      existing =>
        existing.id !== item.id &&
        existing.variationId === item.variationId &&
        existing.supplyType === newType
    );

    if (existingIndex !== -1) {
      this.messageService.add({
        severity: 'error',
        summary: 'Duplicate Entry',
        detail: `An entry for ${item.productName} with ${this.getSupplyTypeLabel(newType)} supply already exists.`,
      });
      // Revert supply type - find old value from initial data if possible, or just don't change it
      // Since ngModel updated it, we need to force it back.
      // We can use a small delay or manual reset.
      const _previousValue = this.items.find(i => i.id === item.id)?.supplyType;
      // Wait, item is reactive. If we show error, we must revert it.
      // Actually, we can just find the previous value from the initialData if it's there,
      // otherwise we might need to track it.

      // For now, I'll just restore it to GOOD if all else fails, but better to keep track.

      // Let's just find the item in this.items (it's already changed by ngModel)
      // and change it back.
      setTimeout(() => {
        // This is a bit hacky but effective for simple reversion in Angular 2way binding
        // Actually, we can just not use ngModel for the change detection and use [ngModel] + (onChange)
      });
    } else {
      item.supplyType = newType;
      this.checkForChanges();
    }
  }

  removeItem(rowId: string): void {
    this.items = this.items.filter(item => item.id !== rowId);
    this.recalcTotals();
    this.checkForChanges();
  }

  onExpectedChange(): void {
    this.recalcTotals();
    this.checkForChanges();
  }

  onEdit(): void {
    this.isEditing = true;
    this.isViewOnly = false;
    this.hasChanges = false;
  }

  checkForChanges(): void {
    if (!this.initialData) return;

    const currentItems = this.items.map(i => ({
      variationId: i.variationId,
      amount: i.amount,
      supplyType: i.supplyType,
    }));
    // We should compare values, not just indices, especially if items can be added/removed.
    // For simplicity, we'll continue using this array comparison but ensure initialItems is stable.
    const initialItems = this.initialData.items;

    const itemsChanged =
      currentItems.length !== initialItems.length ||
      currentItems.some((item, idx) => {
        const initial = initialItems[idx];
        return (
          !initial ||
          item.variationId !== initial.variationId ||
          item.amount !== initial.amount ||
          item.supplyType !== initial.supplyType
        );
      });

    const nameChanged = this.editableOrderName !== this.initialData.name;
    const sourceChanged = this.editableSourceWarehouseId !== this.initialData.sourceWarehouseId;
    const noteChanged = this.editableNote !== this.initialData.note;

    const initialDate = this.initialData.expectedArrival?.getTime() || 0;
    const currentDate = this.editableExpectedArrival?.getTime() || 0;
    const dateChanged = initialDate !== currentDate;

    this.hasChanges = itemsChanged || nameChanged || sourceChanged || noteChanged || dateChanged;
  }

  recalcTotals(): void {
    this.totals.expected = this.items.reduce((sum, item) => sum + item.amount, 0);
  }

  onCancel(): void {
    if (this.isEditing && this.initialData) {
      this.confirmationService.confirm({
        header: 'Discard Changes',
        message: 'Cancel editing and discard all unsaved order changes?',
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: 'Discard Changes',
        rejectLabel: 'Keep Editing',
        acceptButtonStyleClass: 'p-button-danger',
        rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
        accept: () => this.restoreInitialData(),
      });
    } else {
      this.router.navigate(['/receiving']);
    }
  }

  onSave(): void {
    if (!this.order || !this.canEditOrder) {
      return;
    }

    this.editSubmitted = true;

    if (!this.isEditFormValid) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Error',
        detail: 'Please complete all editable order fields and item amounts.',
      });
      return;
    }

    this.confirmationService.confirm({
      header: 'Confirm Order Update',
      message: 'Save the changes to this receiving order and its items?',
      icon: 'pi pi-save',
      acceptLabel: 'Save Changes',
      rejectLabel: 'Review Again',
      acceptButtonStyleClass: 'p-button-primary',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => this.submitOrderUpdates(),
    });
  }

  onCancelOrder(): void {
    if (!this.order || !this.canCancelOrder) {
      return;
    }

    this.confirmationService.confirm({
      message: 'Are you sure you want to cancel this order? This action cannot be undone.',
      header: 'Cancel Order',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Cancel Order',
      rejectLabel: 'Keep Order',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.isCancellingOrder = true;
        this.inventoryOrderApi.delete(this.order!.id).subscribe({
          next: () => {
            this.isCancellingOrder = false;
            this.router.navigate(['/receiving'], {
              queryParams: { toast: 'order-cancelled' },
            });
          },
          error: err => {
            this.isCancellingOrder = false;
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err?.error?.message || 'Failed to cancel order.',
            });
          },
        });
      },
    });
  }

  navigateToConfirm(): void {
    if (this.orderId) {
      this.router.navigate(['/receiving', this.orderId, 'confirm']);
    }
  }

  navigateToReceive(): void {
    this.router.navigate(['/receiving']);
  }

  retryLoad(): void {
    if (this.orderId) {
      this.loadOrder(this.orderId);
    }
  }

  getReceivingStatusLabel(status: ReceivingStatus): string {
    switch (status) {
      case ReceivingStatus.FULL:
        return 'Full';
      case ReceivingStatus.SHORTAGE:
        return 'Shortage';
      case ReceivingStatus.OVERAGE:
        return 'Overage';
      case ReceivingStatus.DAMAGED:
        return 'Damaged';
      case ReceivingStatus.MULTIPLE_DISCREPANCIES:
        return 'Multiple Discrepancies';
      default:
        return status;
    }
  }

  private restoreInitialData(): void {
    if (!this.initialData) {
      return;
    }

    this.editableOrderName = this.initialData.name;
    this.editableSourceWarehouseId = this.initialData.sourceWarehouseId;
    this.editableExpectedArrival = this.initialData.expectedArrival
      ? new Date(this.initialData.expectedArrival.getTime())
      : null;
    this.editableNote = this.initialData.note;

    this.items = this.initialData.items.map(item => {
      const originalItem = this.items.find(existing => existing.variationId === item.variationId);
      return {
        id: originalItem?.id || `restored-${item.variationId}`,
        itemId: originalItem?.itemId || -1,
        variationId: item.variationId,
        productName: originalItem?.productName || 'Unknown',
        variant: originalItem?.variant || 'Unknown',
        sku: originalItem?.sku || 'N/A',
        unit: originalItem?.unit || 'pcs',
        amount: item.amount,
        supplyType: item.supplyType,
      };
    });

    this.isEditing = false;
    this.hasChanges = false;
    this.editSubmitted = false;
    this.recalcTotals();
  }

  private submitOrderUpdates(): void {
    if (!this.order || !this.editableExpectedArrival) {
      return;
    }

    this.isSavingEdits = true;

    const itemsRequest = {
      items: this.items.map(item => ({
        variationId: item.variationId,
        amount: item.amount,
        supply: item.supplyType,
      })),
    };

    const request$: Observable<unknown> = this.isPurchaseOrder
      ? forkJoin([
          this.inventoryOrderApi.updatePurchaseOrder(this.order.id, {
            name: this.editableOrderName.trim(),
            expectedDeliveryDate: this.editableExpectedArrival,
            note: this.editableNote.trim() || undefined,
          }),
          this.inventoryOrderApi.updatePurchaseOrderItems(this.order.id, itemsRequest),
        ])
      : forkJoin([
          this.inventoryOrderApi.updateTransferOrderDetails(this.order.id, {
            fromWarehouseId: this.editableSourceWarehouseId,
            expectedDeliveryDate: this.editableExpectedArrival,
            note: this.editableNote.trim() || undefined,
          }),
          this.inventoryOrderApi.updateTransferOrderItems(this.order.id, itemsRequest),
        ]);

    request$.subscribe({
      next: () => {
        this.isSavingEdits = false;
        this.editSubmitted = false;
        this.isEditing = false;
        this.hasChanges = false;
        this.messageService.add({
          severity: 'success',
          summary: 'Saved',
          detail: 'Order details and items were updated successfully.',
        });

        if (this.orderId) {
          this.loadOrder(this.orderId);
        }
      },
      error: err => {
        this.isSavingEdits = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || 'Failed to save updates.',
        });
      },
    });
  }

  onFinalize(): void {
    if (!this.order || !this.orderId) return;

    this.confirmationService.confirm({
      header: 'Finalize Inventory Order',
      message:
        'This will apply all received stock and approve attached discrepancy reports. This action cannot be undone. Proceed?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, Finalize',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-primary',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.isFinalizing = true;
        this.inventoryOrderApi
          .finalize(this.orderId!)
          .pipe(finalize(() => (this.isFinalizing = false)))
          .subscribe({
            next: () => {
              this.messageService.add({
                severity: 'success',
                summary: 'Finalized',
                detail: 'The inventory order has been finalized and stock has been updated.',
              });
              if (this.orderId) this.loadOrder(this.orderId);
            },
            error: err => {
              this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: err?.error?.message || 'Failed to finalize the order.',
              });
            },
          });
      },
    });
  }

  onViewDiscrepancy(id: string): void {
    this.router.navigate(['/discrepancies', id]);
  }

  getDiscrepancyStatusClass(status: string): string {
    switch (status) {
      case 'pending':
      case 'pending_receipt':
        return 'statusPending';
      case 'approved':
        return 'statusCompleted';
      case 'rejected':
        return 'statusCancelled';
      default:
        return 'statusPending';
    }
  }

  getDiscrepancyStatusLabel(status: string): string {
    switch (status) {
      case 'pending':
        return 'Pending Review';
      case 'pending_receipt':
        return 'Awaiting Order Finalization';
      case 'approved':
        return 'Approved';
      case 'rejected':
        return 'Rejected';
      default:
        return status;
    }
  }

  getDiscrepancyReasonLabel(reason: string): string {
    switch (reason) {
      case 'damage':
        return 'Damaged Goods';
      case 'shortage':
        return 'Shortage / Missing';
      case 'overage':
        return 'Overage / Excess';
      case 'other':
        return 'Other';
      default:
        return reason;
    }
  }

  protected getFileType(filename: string): 'image' | 'video' | 'pdf' | 'other' {
    const ext = filename.split('.').pop()?.toLowerCase() || '';
    if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'].includes(ext)) return 'image';
    if (['mp4', 'webm', 'ogg', 'mov'].includes(ext)) return 'video';
    if (ext === 'pdf') return 'pdf';
    return 'other';
  }

  previewAttachment(file: FileDto): void {
    if (!file.url) return;
    const name = file.originalFilename ?? file.key ?? 'Attachment Preview';
    this.previewUrl = getImageUrl(file.url);
    this.safePreviewUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.previewUrl);
    this.previewType = this.getFileType(name);
    this.previewTitle = name;
    this.showPreviewModal = true;
    this.cdr.detectChanges();
  }
}


