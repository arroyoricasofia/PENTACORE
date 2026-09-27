import { Title, DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { MessageService, ConfirmationService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { SkeletonModule } from 'primeng/skeleton';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';
import { TextareaModule } from 'primeng/textarea';

import {
  InventoryItem,
  SelectFromInventoryModal,
} from '../../../receiving/components/select-from-inventory-modal/select-from-inventory-modal';
import { PurchaseRequisitionsApiService } from '../../services/purchase-requisitions-api.service';
import { PurchaseOrderApiService } from '../../../receiving/services/purchase-order-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { SupplierApiService } from '../../../suppliers/services/supplier-api';
import { InventoryApiService } from '../../../inventory/services/inventory-api';
import { AuthService } from '../../../../core/services/auth-service';
import {
  PurchaseRequisition,
  PurchaseRequisitionStatus,
  PermissionAction,
  PurchaseOrderType,
  SupplyType,
  UserType,
  User,
} from '@pentacore/models';
import type { PurchaseRequisitionUpdateRequest } from '@pentacore/validators';
import { catchError, finalize, forkJoin, map, of, timeout } from 'rxjs';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import { getImageUrl } from '../../../../core/services/get-image-url';

interface DisplayItem {
  readonly id: number;
  readonly variationId: number;
  readonly productName: string;
  readonly variant: string;
  readonly sku: string;
  readonly unit: string;
  readonly amount: number;
  readonly price: number;
  readonly totalPrice: number;
  readonly confirmedAmount?: number;
  readonly receivedGood?: number;
  readonly damaged?: number;
  readonly semiDamaged?: number;
  readonly shortage?: number;
}

interface EditableItem {
  readonly id?: number;
  readonly variationId: number;
  readonly productName: string;
  readonly variant: string;
  readonly sku: string;
  readonly unit: string;
  amount: number;
  price: number;
  totalPrice: number;
  supplierStocks?: number | null;
}

interface SelectOption {
  label: string;
  value: string;
}

@Component({
  selector: 'app-purchase-order-details-page',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    DatePipe,
    FormsModule,
    ButtonModule,
    ToastModule,
    SkeletonModule,
    ConfirmDialogModule,
    InputNumberModule,
    SelectModule,
    DatePickerModule,
    TextareaModule,
    DialogModule,
    SelectFromInventoryModal,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './purchase-order-details-page.html',
  styleUrl: './purchase-order-details-page.scss',
})
export class PurchaseOrderDetailsPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);
  private apiService = inject(PurchaseRequisitionsApiService);
  private warehouseApi = inject(WarehouseApiService);
  private purchaseOrderApi = inject(PurchaseOrderApiService);
  private supplierApi = inject(SupplierApiService);
  protected authService = inject(AuthService);
  private inventoryApi = inject(InventoryApiService);
  private cdr = inject(ChangeDetectorRef);
  private sanitizer = inject(DomSanitizer);

  safePreviewUrl: SafeResourceUrl | null = null;
  previewUrl = '';
  previewType = '';
  previewTitle = '';
  showPreviewModal = false;

  readonly PermissionAction = PermissionAction;
  readonly RequisitionStatus = PurchaseRequisitionStatus;
  readonly PurchaseOrderType = PurchaseOrderType;
  readonly Math = Math;
  readonly today = new Date();

  requisitionId: string | null = null;
  requisition: PurchaseRequisition | null = null;
  items: DisplayItem[] = [];
  totalUnits = 0;
  totalConfirmedUnits = 0;
  totalReceivedUnits = 0;
  grandTotal = 0;

  // Mark as Paid State
  supplierCredit = 0;
  showMarkPaidDialog = false;
  markPaidUseCredit = false;
  markPaidCreditAmount: number | null = null;
  isMarkingPaid = false;

  // Edit Mode state
  isEditing = false;
  isSavingEdits = false;
  editSubmitted = false;
  editableWarehouseId = '';
  editableSupplierId = '';
  editableExpectedDate: Date | null = null;
  editableNote = '';
  editableItems: EditableItem[] = [];
  showSelectFromInventoryModal = false;

  warehouseOptions: SelectOption[] = [];
  supplierOptions: SelectOption[] = [];

  isLoading = false;
  isCancelling = false;
  isDownloading = false;
  loadError: string | null = null;

  get canViewAttachment(): boolean {
    const user = this.authService.currentUser();
    if (!user) return false;

    if (user.userType === UserType.ROOT || (user.userType as string) === 'root') {
      return true;
    }

    const roleNames: string[] = [];
    if (user.accessContext?.roles) {
      roleNames.push(...user.accessContext.roles);
    }
    if (user.roles) {
      user.roles.forEach(r => {
        if (r?.roleName) roleNames.push(r.roleName);
      });
    }
    const record = user as unknown as Record<string, unknown>;
    if (typeof record['roleName'] === 'string') roleNames.push(record['roleName']);
    if (record['role'] && typeof (record['role'] as { name?: string }).name === 'string') {
      roleNames.push((record['role'] as { name: string }).name);
    }

    return roleNames.some(r => {
      const lower = r.toLowerCase();
      return lower === 'administrator' || lower === 'root administrator' || lower === 'owner' || lower === 'root';
    });
  }

  get existingVariationIds(): number[] {
    return this.editableItems.map(i => i.variationId);
  }

  get editTotalUnits(): number {
    return this.editableItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  }

  get editGrandTotal(): number {
    return this.editableItems.reduce(
      (sum, item) => sum + (Number(item.amount) || 0) * (Number(item.price) || 0),
      0
    );
  }

  isEditItemDisabled(item: EditableItem): boolean {
    if (this.requisition?.type !== PurchaseOrderType.BACKORDER) return false;
    return item.supplierStocks === null || item.supplierStocks === undefined || item.supplierStocks <= 0;
  }

  get isEditFormValid(): boolean {
    const isBackorder = this.requisition?.type === PurchaseOrderType.BACKORDER;
    return (
      this.editableItems.length > 0 &&
      this.editableItems.every(i => {
        if (isBackorder && this.isEditItemDisabled(i)) return false;
        const amount = Number(i.amount) || 0;
        const price = Number(i.price) || 0;
        if (amount <= 0 || price < 0) return false;
        if (isBackorder && amount > (i.supplierStocks ?? 0)) return false;
        return true;
      })
    );
  }

  ngOnInit(): void {
    this.titleService.setTitle(`Purchase Request Details | ${this.brandThemeService.companyName()}`);
    this.requisitionId = this.route.snapshot.paramMap.get('id');

    if (this.requisitionId) {
      this.loadRequisition(this.requisitionId);
    }

    this.showRouteToast();
  }

  private loadOptions(): void {
    this.warehouseApi.getAll().subscribe({
      next: warehouses => {
        const isRestricted = this.authService.isWarehouseRestricted();
        const allowedIds = this.authService.allowedWarehouseIds() || [];
        const filtered = isRestricted
          ? warehouses.filter(w => allowedIds.includes(w.id))
          : warehouses;
        this.warehouseOptions = filtered.map(w => ({ label: w.name, value: w.id }));
      },
    });

    this.supplierApi.getAll().subscribe({
      next: suppliersData => {
        const suppliers = Array.isArray(suppliersData?.suppliers) ? suppliersData.suppliers : [];
        this.supplierOptions = suppliers.map(s => ({ label: s.name, value: s.id }));
      },
    });
  }

  private showRouteToast(): void {
    const toast = this.route.snapshot.queryParamMap.get('toast');
    if (!toast) return;

    if (toast === 'requisition-created') {
      setTimeout(() => {
        this.messageService.add({
          severity: 'success',
          summary: 'Requisition Created',
          detail: 'The purchase requisition was created successfully.',
          life: 4000,
        });
        this.cdr.markForCheck();
      });
    } else if (toast === 'requisition-updated') {
      setTimeout(() => {
        this.messageService.add({
          severity: 'success',
          summary: 'Requisition Updated',
          detail: 'The purchase requisition was updated successfully.',
          life: 4000,
        });
        this.cdr.markForCheck();
      });
    } else if (toast === 'purchase-order-created') {
      setTimeout(() => {
        this.messageService.add({
          severity: 'success',
          summary: 'Transaction Confirmed',
          detail: 'The purchase order was confirmed and created successfully.',
          life: 4000,
        });
        this.cdr.markForCheck();
      });
    }

    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { toast: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  loadRequisition(id: string): void {
    this.loadError = null;
    this.isLoading = true;
    this.cdr.detectChanges();

    this.apiService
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
          this.mapItems();

          const supplierId = this.getSupplierId();
          if (supplierId) {
            this.supplierApi.get(supplierId).subscribe({
              next: s => {
                this.supplierCredit = Number(s?.credit) || 0;
                this.cdr.detectChanges();
              },
            });
          }

          this.cdr.detectChanges();
        },
        error: err => {
          let detail = 'Failed to load requisition details.';
          if (err?.name === 'TimeoutError') {
            detail = 'The request timed out.';
          }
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
      this.totalUnits = 0;
      this.grandTotal = 0;
      return;
    }

    const isConfirmed = this.requisition.status !== PurchaseRequisitionStatus.PENDING;
    const inventoryOrderItems = this.requisition.purchaseOrder?.inventoryOrder?.items || [];

    this.items = this.requisition.items.map(item => {
      const ioItem = inventoryOrderItems.find(i => i.variationId === item.variationId);
      const price = Number(item.price) || 0;
      const amount = Number(item.amount) || 0;
      const confirmedAmount = ioItem?.expectedAmount ?? ioItem?.amount ?? (isConfirmed ? amount : undefined);
      const effectiveQty = isConfirmed && confirmedAmount != null ? confirmedAmount : amount;
      const receivedGood =
        ioItem?.received ??
        (this.requisition?.status === PurchaseRequisitionStatus.COMPLETED
          ? (confirmedAmount ?? amount)
          : undefined);
      const damaged =
        (Number(ioItem?.receivedDamaged) || 0) + (Number(ioItem?.receivedSemiDamaged) || 0);
      const shortage =
        confirmedAmount != null && receivedGood != null
          ? Math.max(0, confirmedAmount - (receivedGood + damaged))
          : 0;

      return {
        id: item.id,
        variationId: item.variationId,
        productName: item.variation?.product?.name || 'Unknown Product',
        variant: item.variation?.name || item.variation?.sku || 'Unknown Variant',
        sku: item.variation?.sku || 'N/A',
        unit: item.variation?.product?.measurement || 'pcs',
        amount,
        price,
        totalPrice: effectiveQty * price,
        confirmedAmount,
        receivedGood,
        damaged,
        shortage,
      };
    });

    this.totalUnits = this.items.reduce((sum, item) => sum + item.amount, 0);
    this.totalConfirmedUnits = this.items.reduce((sum, item) => sum + (item.confirmedAmount ?? item.amount), 0);
    this.totalReceivedUnits = this.items.reduce((sum, item) => sum + (item.receivedGood ?? 0), 0);
    this.grandTotal =
      Number(this.requisition.totalAmount ?? this.requisition.total_amount) ||
      this.items.reduce((sum, item) => sum + item.totalPrice, 0);
  }

  refreshAllStocks(): void {
    if (this.editableItems.length === 0) return;

    const warehouseId = this.editableWarehouseId || null;
    const supplierId = this.editableSupplierId || null;

    const requests = this.editableItems.map(item =>
      this.inventoryApi.get(warehouseId, item.variationId, supplierId).pipe(
        map(inv => ({
          variationId: item.variationId,
          supplierStocks: inv.supplierStocks ?? null,
        })),
        catchError(() => of({
          variationId: item.variationId,
          supplierStocks: null,
        }))
      )
    );

    forkJoin(requests).subscribe(results => {
      this.editableItems = this.editableItems.map(item => {
        const res = results.find(r => r.variationId === item.variationId);
        return res
          ? {
              ...item,
              supplierStocks: res.supplierStocks,
            }
          : item;
      });
      this.cdr.detectChanges();
    });
  }

  startEditing(): void {
    if (!this.requisition) return;

    this.editableWarehouseId = this.requisition.warehouseId || '';
    this.editableSupplierId = this.requisition.supplierId || '';
    this.editableExpectedDate = this.requisition.expectedDeliveryDate
      ? new Date(this.requisition.expectedDeliveryDate)
      : null;
    this.editableNote = this.requisition.note || '';

    this.editableItems = this.items.map(item => ({
      id: item.id,
      variationId: item.variationId,
      productName: item.productName,
      variant: item.variant,
      sku: item.sku,
      unit: item.unit,
      amount: item.amount,
      price: item.price,
      totalPrice: item.totalPrice,
      supplierStocks: null,
    }));

    this.isEditing = true;
    this.editSubmitted = false;

    this.refreshAllStocks();

    if (this.warehouseOptions.length === 0 || this.supplierOptions.length === 0) {
      this.loadOptions();
    }
  }

  cancelEditing(): void {
    this.isEditing = false;
    this.editSubmitted = false;
  }

  onChooseItem(): void {
    this.showSelectFromInventoryModal = true;
  }

  onInventoryAdded(selected: InventoryItem[]): void {
    const existingIds = new Set(this.editableItems.map(i => i.variationId));
    selected.forEach(item => {
      const varId = item.variationId || Number(item.id);
      if (varId && !existingIds.has(varId)) {
        existingIds.add(varId);
        this.editableItems.push({
          variationId: varId,
          productName: item.productName || 'Unknown Product',
          variant: item.variant || item.sku || 'Unknown Variant',
          sku: item.sku || 'N/A',
          unit: item.unit || 'pcs',
          amount: item.orderAmount ?? item.amount ?? 1,
          price: 0,
          totalPrice: 0,
          supplierStocks: item.supplierStock ?? null,
        });
      }
    });
    this.refreshAllStocks();
  }

  removeItem(item: EditableItem): void {
    this.editableItems = this.editableItems.filter(i => i !== item);
    this.cdr.detectChanges();
  }

  updateItemTotal(item: EditableItem): void {
    item.totalPrice = (Number(item.amount) || 0) * (Number(item.price) || 0);
  }

  isEditItemAmountInvalid(item: EditableItem): boolean {
    const isBackorder = this.requisition?.type === PurchaseOrderType.BACKORDER;
    if (isBackorder && this.isEditItemDisabled(item)) {
      return true;
    }

    const baseInvalid = !item.amount || item.amount <= 0;
    if (baseInvalid) return this.editSubmitted;

    if (isBackorder) {
      const limit = item.supplierStocks ?? 0;
      if (item.amount > limit) {
        return true;
      }
    }
    return false;
  }

  isEditItemPriceInvalid(item: EditableItem): boolean {
    return this.editSubmitted && (item.price === null || item.price === undefined || item.price < 0);
  }

  saveEdits(): void {
    this.editSubmitted = true;
    if (!this.isEditFormValid) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Error',
        detail: 'Please ensure all items have valid quantities and non-negative prices.',
      });
      return;
    }

    this.confirmationService.confirm({
      header: 'Save Changes',
      message: 'Save updates to this purchase request with the updated items and pricing?',
      icon: 'pi pi-file-check',
      acceptLabel: 'Save Changes',
      rejectLabel: 'Review Again',
      acceptButtonStyleClass: 'p-button-primary',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        if (!this.requisitionId) return;
        this.isSavingEdits = true;

        const payload: PurchaseRequisitionUpdateRequest = {
          warehouseId: this.editableWarehouseId || undefined,
          supplierId: this.editableSupplierId || undefined,
          expectedDeliveryDate: this.editableExpectedDate
            ? (this.editableExpectedDate as unknown as Date)
            : undefined,
          note: this.editableNote || undefined,
          expectedPallets: null,
          items: this.editableItems.map(i => ({
            variationId: i.variationId,
            amount: Number(i.amount) || 0,
            price: Number(i.price) || 0,
            supply: SupplyType.GOOD,
          })),
        };

        this.apiService.updateRequisition(this.requisitionId, payload).subscribe({
          next: () => {
            this.isSavingEdits = false;
            this.isEditing = false;
            this.messageService.add({
              severity: 'success',
              summary: 'Request Updated',
              detail: 'The purchase request was updated successfully.',
            });
            this.loadRequisition(this.requisitionId!);
          },
          error: err => {
            this.isSavingEdits = false;
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err?.error?.message || 'Failed to update purchase request.',
            });
          },
        });
      },
    });
  }

  getStatusLabel(status: string): string {
    switch (status) {
      case PurchaseRequisitionStatus.PENDING:
        return 'Pending';
      case PurchaseRequisitionStatus.ORDERED:
        return 'Ordered';
      case PurchaseRequisitionStatus.RECEIVED:
        return 'Received';
      case PurchaseRequisitionStatus.COMPLETED:
        return 'Completed';
      case PurchaseRequisitionStatus.CANCELLED:
        return 'Cancelled';
      default:
        return status;
    }
  }

  getStatusClass(status: string): string {
    switch (status) {
      case PurchaseRequisitionStatus.PENDING:
        return 'statusPending';
      case PurchaseRequisitionStatus.ORDERED:
        return 'statusOrdered';
      case PurchaseRequisitionStatus.RECEIVED:
        return 'statusReceived';
      case PurchaseRequisitionStatus.COMPLETED:
        return 'statusCompleted';
      case PurchaseRequisitionStatus.CANCELLED:
        return 'statusCancelled';
      default:
        return '';
    }
  }

  getSupplierName(): string {
    if (!this.requisition) return 'N/A';
    const req = this.requisition as unknown as Record<string, unknown>;
    const po = this.requisition.purchaseOrder as unknown as Record<string, unknown> | undefined;
    const supplier =
      (req['supplier'] as { name?: string } | undefined) ||
      (po?.['supplier'] as { name?: string } | undefined);
    return supplier?.name || 'N/A';
  }

  getSupplierId(): string | null {
    if (!this.requisition) return null;
    const req = this.requisition as unknown as Record<string, unknown>;
    const po = this.requisition.purchaseOrder as unknown as Record<string, unknown> | undefined;
    const supplier =
      (req['supplier'] as { id?: string } | undefined) ||
      (po?.['supplier'] as { id?: string } | undefined);
    const supplierId =
      supplier?.id ||
      po?.['supplierId'] ||
      (req['supplierId'] as string | undefined) ||
      (req['supplier_id'] as string | undefined);
    return (supplierId as string) || null;
  }

  getPoTypeLabel(): string {
    if (!this.requisition) return 'Restock';
    const req = this.requisition as unknown as Record<string, unknown>;
    const rawType = ((req['poType'] || req['type'] || req['po_type']) as string | undefined)?.toUpperCase();
    if (rawType === 'BACKORDER') return 'Backorder';
    if (rawType === 'GENERAL') return 'General Purchase';
    return 'Restock';
  }

  getExpectedDeliveryDate(): string | null {
    if (!this.requisition) return null;
    const req = this.requisition as unknown as Record<string, unknown>;
    const dateVal = (req['expectedDeliveryDate'] ||
      req['expected_delivery_date'] ||
      this.requisition.purchaseOrder?.inventoryOrder?.expectedDeliveryDate) as string | undefined;
    return dateVal || null;
  }

  getConfirmedBy(): string {
    const creator = this.requisition?.purchaseOrder?.inventoryOrder?.creator;
    if (creator?.firstName || creator?.lastName) {
      return `${creator.firstName ?? ''} ${creator.lastName ?? ''}`.trim();
    }
    return 'N/A';
  }

  getDateConfirmed(): string | null {
    return this.requisition?.purchaseOrder?.inventoryOrder?.createdAt || null;
  }

  getProformaInvoiceNo(): string {
    return this.requisition?.purchaseOrder?.inventoryOrder?.name || 'N/A';
  }

  getConfirmedDeliveryDate(): string | null {
    return this.requisition?.purchaseOrder?.inventoryOrder?.expectedDeliveryDate || null;
  }

  getExpectedPallets(): number | string {
    const pallets =
      this.requisition?.expectedPallets ??
      this.requisition?.purchaseOrder?.inventoryOrder?.expectedPallets;
    return pallets !== null && pallets !== undefined ? pallets : 'N/A';
  }

  getAttachment(): { name: string; url: string } | null {
    const order = this.requisition?.purchaseOrder?.inventoryOrder as unknown as Record<string, unknown> | undefined;
    const attachments = (order?.['attachments'] || order?.['files']) as
      | { name?: string; originalFilename?: string; fileUrl?: string; url?: string; path?: string; key?: string }[]
      | undefined;
    if (!attachments || attachments.length === 0) return null;
    const file = attachments[0];
    const rawUrl = file.fileUrl || file.url || (file.key ? `/uploads/${file.key}` : '') || (file.path ? `/uploads/${file.path}` : '');
    if (!rawUrl) return null;
    return {
      name: file.originalFilename || file.name || file.key || 'Proforma Invoice Attachment',
      url: getImageUrl(rawUrl),
    };
  }

  previewAttachmentFile(url: string, name: string): void {
    if (!url) return;
    const fullUrl = getImageUrl(url);
    this.previewUrl = fullUrl;
    this.safePreviewUrl = this.sanitizer.bypassSecurityTrustResourceUrl(fullUrl);
    this.previewType = this.getFileType(name);
    this.previewTitle = name;
    this.showPreviewModal = true;
    this.cdr.detectChanges();
  }

  getFileType(filename: string): 'image' | 'video' | 'pdf' | 'other' {
    const ext = filename.split('.').pop()?.toLowerCase() || '';
    if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'].includes(ext)) return 'image';
    if (['mp4', 'webm', 'ogg', 'mov'].includes(ext)) return 'video';
    if (ext === 'pdf') return 'pdf';
    return 'other';
  }

  getAttachmentIcon(filename: string): string {
    const type = this.getFileType(filename);
    if (type === 'image') return 'pi pi-image';
    if (type === 'video') return 'pi pi-video';
    if (type === 'pdf') return 'pi pi-file-pdf';
    return 'pi pi-file';
  }

  hasProformaDetails(): boolean {
    if (!this.requisition) return false;
    return (
      this.requisition.status === PurchaseRequisitionStatus.ORDERED ||
      this.requisition.status === PurchaseRequisitionStatus.RECEIVED ||
      this.requisition.status === PurchaseRequisitionStatus.COMPLETED
    );
  }

  hasReceivingDetails(): boolean {
    if (!this.requisition) return false;
    return (
      this.requisition.status === PurchaseRequisitionStatus.RECEIVED ||
      this.requisition.status === PurchaseRequisitionStatus.COMPLETED
    );
  }

  getInventoryOrderId(): string | null {
    return (
      this.requisition?.purchaseOrder?.inventoryOrder?.id ||
      this.requisition?.purchaseOrder?.inventoryOrderId ||
      null
    );
  }

  getReceivingStatus(): string {
    const raw = this.requisition?.purchaseOrder?.inventoryOrder?.receivingStatus;
    if (!raw) return 'VERIFIED';
    return String(raw).toUpperCase();
  }

  getReceivingStatusClass(): string {
    const status = this.getReceivingStatus();
    switch (status) {
      case 'FULL':
        return 'statusFull';
      case 'SHORTAGE':
        return 'statusShortage';
      case 'OVERAGE':
        return 'statusOverage';
      case 'DAMAGED':
      case 'MULTIPLE_DISCREPANCIES':
        return 'statusDamaged';
      default:
        return 'statusVerified';
    }
  }

  getDateReceived(): string | null {
    return (this.requisition?.purchaseOrder?.inventoryOrder?.receivedAt as unknown as string) || null;
  }

  getReceivedPallets(): number | string {
    const p = this.requisition?.purchaseOrder?.inventoryOrder?.receivedPallets;
    return p !== null && p !== undefined ? p : 'N/A';
  }

  getReceivingStaff(): string {
    const staff = this.requisition?.purchaseOrder?.inventoryOrder?.staff as User[] | null | undefined;
    if (staff && staff.length > 0) {
      return staff
        .map((s: User) => `${s.firstName || ''} ${s.lastName || ''}`.trim())
        .filter(Boolean)
        .join(', ');
    }
    return 'Warehouse Dock Team';
  }

  getVerifiedBy(): string {
    const verifier = this.requisition?.purchaseOrder?.inventoryOrder?.verifier;
    if (verifier?.firstName || verifier?.lastName) {
      return `${verifier.firstName ?? ''} ${verifier.lastName ?? ''}`.trim();
    }
    return 'Warehouse Supervisor';
  }

  getDateVerified(): string | null {
    return (this.requisition?.purchaseOrder?.inventoryOrder?.completedAt as unknown as string) || null;
  }

  onCancelRequisition(): void {
    if (!this.requisition) return;

    this.confirmationService.confirm({
      message: 'Are you sure you want to cancel this purchase request? This action cannot be undone.',
      header: 'Cancel Purchase Request',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Cancel Request',
      rejectLabel: 'Keep Request',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.isCancelling = true;
        this.apiService.cancelRequisition(this.requisition!.id).subscribe({
          next: () => {
            this.isCancelling = false;
            this.router.navigate(['/purchase-orders'], {
              queryParams: { toast: 'requisition-cancelled' },
            });
          },
          error: err => {
            this.isCancelling = false;
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err?.error?.message || 'Failed to cancel purchase request.',
            });
          },
        });
      },
    });
  }

  navigateToConfirm(): void {
    if (this.requisitionId) {
      this.router.navigate(['/purchase-orders', this.requisitionId, 'confirm']);
    }
  }

  navigateBack(): void {
    this.router.navigate(['/purchase-orders']);
  }

  retryLoad(): void {
    if (this.requisitionId) {
      this.loadRequisition(this.requisitionId);
    }
  }

  onDownloadPdf(type?: 'requisition' | 'receipt'): void {
    if (!this.requisitionId || this.isDownloading) return;

    const isCompleted = this.requisition?.status === PurchaseRequisitionStatus.COMPLETED;
    const downloadType = type ?? (isCompleted ? 'receipt' : 'requisition');

    this.isDownloading = true;
    this.apiService
      .downloadRequisition(this.requisitionId, downloadType)
      .pipe(
        timeout(30000),
        finalize(() => {
          this.isDownloading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: blob => {
          const url = window.URL.createObjectURL(blob);
          const anchor = document.createElement('a');
          anchor.href = url;
          const base = (this.requisition?.name || 'purchase-request').replace(/^PO-/i, 'PR-');
          anchor.download =
            downloadType === 'receipt' ? `${base}_transaction_receipt.pdf` : `${base}.pdf`;
          anchor.click();
          window.URL.revokeObjectURL(url);
        },
        error: err => {
          let detail = 'Failed to download PDF.';
          if (err?.name === 'TimeoutError') {
            detail = 'The PDF generation timed out. Please try again.';
          }
          this.messageService.add({ severity: 'error', summary: 'Error', detail });
        },
      });
  }

  isPurchaseOrderPaid(): boolean {
    return Boolean(this.requisition?.purchaseOrder?.paid);
  }

  getPaidAmount(): number {
    const po = this.requisition?.purchaseOrder;
    if (po?.paidAmount !== null && po?.paidAmount !== undefined) {
      return Number(po.paidAmount) || 0;
    }
    return this.isPurchaseOrderPaid() ? this.grandTotal : 0;
  }

  getCreditAmount(): number {
    return Number(this.requisition?.purchaseOrder?.creditAmount) || 0;
  }

  getDirectPaymentAmount(): number {
    return Math.max(0, this.getPaidAmount() - this.getCreditAmount());
  }

  getPurchaseOrderId(): number | null {
    return this.requisition?.purchaseOrder?.id ?? null;
  }

  openMarkAsPaidModal(): void {
    this.markPaidUseCredit = false;
    this.markPaidCreditAmount = null;
    this.showMarkPaidDialog = true;
  }

  closeMarkAsPaidModal(): void {
    this.showMarkPaidDialog = false;
    this.markPaidUseCredit = false;
    this.markPaidCreditAmount = null;
  }

  confirmMarkAsPaid(): void {
    const poId = this.getPurchaseOrderId();
    if (!poId) {
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: 'No purchase order found to mark as paid.',
      });
      return;
    }

    this.isMarkingPaid = true;
    const body = {
      credit_amount:
        this.markPaidUseCredit && this.markPaidCreditAmount ? this.markPaidCreditAmount : undefined,
    };

    this.purchaseOrderApi.markAsPaid(poId, body).subscribe({
      next: () => {
        this.isMarkingPaid = false;
        this.showMarkPaidDialog = false;
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Purchase order marked as paid.',
        });
        if (this.requisitionId) {
          this.loadRequisition(this.requisitionId);
        }
      },
      error: err => {
        this.isMarkingPaid = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || 'Failed to mark purchase order as paid.',
        });
      },
    });
  }
}

