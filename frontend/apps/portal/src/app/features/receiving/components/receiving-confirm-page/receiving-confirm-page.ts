import { Title, DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { SkeletonModule } from 'primeng/skeleton';
import { TagModule } from 'primeng/tag';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { TextareaModule } from 'primeng/textarea';
import { DialogModule } from 'primeng/dialog';
import { DatePickerModule } from 'primeng/datepicker';


import { InventoryOrderApiService } from '../../services/inventory-order-api';
import { PurchaseOrderApiService } from '../../services/purchase-order-api';
import { TransferOrderApiService } from '../../services/transfer-order-api';
import { AccountsApiService } from '../../../accounts/services/accounts-api';
import { AuthService } from '../../../../core/services/auth-service';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { DiscrepancyReportsApiService } from '../../../discrepancy-reports/services/discrepancy-reports-api';
import {
  InventoryOrder,
  InventoryOrderItem,
  InventoryOrderStatus,
  InventoryOrderType,
  ReceivingType,
  SupplyType,
  TransferOrder,
  Variation,
  PermissionAction,
  DiscrepancyReportReason,
} from '@pentacore/models';
import {
  SelectFromInventoryModal,
  InventoryItem,
} from '../select-from-inventory-modal/select-from-inventory-modal';
import {
  SelectFromOrderModal,
  OrderModalItem,
} from '../select-from-order-modal/select-from-order-modal';
import {
  ConfirmInventoryOrderItem,
  ConfirmPurchaseOrderRequest,
  ConfirmTransferOrderRequest,
  EmployeeIndexRequest,
} from '@pentacore/validators';
import { finalize, timeout } from 'rxjs';
import { getImageUrl } from '../../../../core/services/get-image-url';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';
import { isImageFile } from '../../../../shared/utils/file-validation';

type OrderMode = 'PO' | 'TO' | 'RET';

export interface DraftDiscrepancyItem {
  id: string;
  discrepancyItemId?: number;
  variationId: number;
  productName: string;
  variant: string;
  sku: string;
  unit: string;
  semiDamaged: number;
  damaged: number;
  sourceSupply?: 'good' | 'semi-damaged' | 'damaged';
  status?: number;
}

export interface DraftDiscrepancy {
  id: string;
  pallet?: number | null;
  reason: DiscrepancyReportReason | '';
  description?: string;
  warehouseSupervisorId?: string;
  attachmentIds: string[];
  items: DraftDiscrepancyItem[];
  isCollapsed?: boolean;
  attachments: {
    id: string;
    name: string;
    size: string;
    uploading: boolean;
    url?: string;
  }[];
}


interface SelectOption {
  label: string;
  value: string;
}

interface OrderInfo {
  id: string;
  mode: OrderMode;
  warehouseId: string;
  source: string;
  status: InventoryOrderStatus;
  name?: string;
  expectedPallets?: number | null;
}

interface EditableOrderItem {
  readonly id: string;
  readonly itemId?: number;
  readonly variationId: number;
  readonly productName: string;
  readonly variant: string;
  readonly sku: string;
  readonly unit: string;
  readonly amount: number; // Expected
  readonly supplyType: SupplyType;
  receivingType: ReceivingType;
  good: number; // Total quantity received for this item row
}

interface GroupedExpectedItem {
  readonly key: string;
  readonly variationId: number;
  readonly productName: string;
  readonly variant: string;
  readonly sku: string;
  readonly unit: string;
  expectedGood: number;
  expectedSemiDamaged: number;
  expectedDamaged: number;
  receivedGood: number;
}

interface Totals {
  expected: number;
  totalReceived: number;
}

interface Confirmation {
  warehouseSupervisor: string;
  notes: string;
  warehouseId: string;
  receivedPallets: number | null;
  receivedAt: Date | null;
}

@Component({
  selector: 'app-receiving-confirm-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    InputNumberModule,
    SelectModule,
    ToastModule,
    TagModule,
    SkeletonModule,
    ConfirmDialogModule,
    SelectFromInventoryModal,
    SelectFromOrderModal,
    TextareaModule,
    DialogModule,
    DatePickerModule,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './receiving-confirm-page.html',
  styleUrl: './receiving-confirm-page.scss',
})
export class ReceivingConfirmPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

  private inventoryOrderApi = inject(InventoryOrderApiService);
  private purchaseOrderApi = inject(PurchaseOrderApiService);
  private transferOrderApi = inject(TransferOrderApiService);
  private discrepancyReportsApi = inject(DiscrepancyReportsApiService);
  private accountsApi = inject(AccountsApiService);
  private warehouseApi = inject(WarehouseApiService);
  private cdr = inject(ChangeDetectorRef);
  private sanitizer = inject(DomSanitizer);
  protected authService = inject(AuthService);

  safePreviewUrl: SafeResourceUrl | null = null;
  previewUrl = '';
  previewType = '';
  previewTitle = '';
  showPreviewModal = false;


  readonly PermissionAction = PermissionAction;
  protected getImageUrl = getImageUrl;


  orderId: string | null = null;
  isLoading = false;
  loadError: string | null = null;
  submitted = false;

  order: OrderInfo | null = null;
  items: EditableOrderItem[] = [];
  groupedExpectedItems: GroupedExpectedItem[] = [];

  supervisorOptions: SelectOption[] = [];
  warehouseOptions: SelectOption[] = [];

  totals: Totals = {
    expected: 0,
    totalReceived: 0,
  };

  discrepancies: string[] = [];
  draftDiscrepancies: DraftDiscrepancy[] = [];
  orderAttachments: {
    id: string;
    name: string;
    size: string;
    uploading: boolean;
    url?: string;
  }[] = [];
  orderAttachmentIds: string[] = [];
  showDiscrepancyItemsModal = false;
  activeDiscrepancyIndex = -1;
  reasonOptions: SelectOption[] = [];

  confirmation: Confirmation = {
    warehouseSupervisor: '',
    notes: '',
    warehouseId: '',
    receivedPallets: null,
    receivedAt: new Date(),
  };

  isVariationSelectorVisible = false;

  get isPurchaseOrder(): boolean {
    return this.order?.mode === 'PO';
  }

  get isTransferOrder(): boolean {
    return this.order?.mode === 'TO';
  }

  get isReturnOrder(): boolean {
    return this.order?.mode === 'RET';
  }

  get isConfirmationValid(): boolean {
    if (this.isReturnOrder) {
      return !!this.confirmation.warehouseSupervisor && !!this.confirmation.warehouseId;
    }
    return !!this.confirmation.warehouseSupervisor;
  }

  get unexpectedItems(): EditableOrderItem[] {
    return this.items.filter(item => item.receivingType === ReceivingType.UNEXPECTED);
  }

  ngOnInit(): void {
    this.titleService.setTitle(`Confirm Receiving | ${this.brandThemeService.companyName()}`);
    this.orderId = this.route.snapshot.paramMap.get('id');

    this.loadStaffOptions();
    this.loadWarehouseOptions();
    this.populateReasonOptions();

    if (this.orderId) {
      this.loadOrder(this.orderId);
    }
  }

  loadStaffOptions(warehouseId?: string): void {
    const targetWarehouse = warehouseId || this.confirmation.warehouseId || this.order?.warehouseId;
    const params: EmployeeIndexRequest = {
      role: ['warehouse-supervisor'],
      pageSize: 100,
      page: 1,
    };

    if (targetWarehouse) {
      params.warehouses = [targetWarehouse];
    }

    this.accountsApi.getAll(params).subscribe({
      next: users => {
        this.supervisorOptions = users.map(u => ({
          label: `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email,
          value: u.id,
        }));
        this.cdr.detectChanges();
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load staff options',
        });
        this.cdr.detectChanges();
      },
    });
  }

  loadWarehouseOptions(): void {
    this.warehouseApi.getAll().subscribe({
      next: list => {
        let filtered = list;
        if (this.authService.isWarehouseRestricted()) {
          const allowedIds = this.authService.allowedWarehouseIds() || [];
          filtered = list.filter(w => allowedIds.includes(w.id));
        }

        this.warehouseOptions = filtered.map(w => ({
          label: w.name,
          value: w.id,
        }));

        if (this.order && this.isReturnOrder) {
          const defaultVal = this.order.warehouseId;
          const exists = this.warehouseOptions.some(opt => opt.value === defaultVal);
          if (exists) {
            this.confirmation.warehouseId = defaultVal;
          } else if (this.warehouseOptions.length > 0) {
            this.confirmation.warehouseId = this.warehouseOptions[0].value;
          }
        }
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load warehouse options',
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
          if (
            order.status === InventoryOrderStatus.COMPLETED ||
            order.status === InventoryOrderStatus.CANCELLED
          ) {
            this.router.navigate(['/receiving', id, 'details']);
            return;
          }
          if (
            order.type === InventoryOrderType.TRANSFER &&
            order.status !== InventoryOrderStatus.SHIPPED
          ) {
            this.messageService.add({
              severity: 'warn',
              summary: 'Shipment Not in Transit',
              detail:
                'Transfer order has not been dispatched yet. Receiving cannot be initiated until the shipment is in transit.',
              life: 5000,
            });
            this.router.navigate(['/receiving', id, 'details']);
            return;
          }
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
        error: _err => {
          this.order = null;
          this.loadError = 'Failed to load order for confirmation.';
          this.cdr.detectChanges();
        },
      });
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
      source,
      warehouseId: order.warehouseId,
      status: order.status,
      name: order.name,
      expectedPallets: order.expectedPallets,
    };
    this.confirmation.receivedPallets = mode === 'RET' ? null : (order.expectedPallets ?? null);

    const defaultVal = order.warehouseId;
    const exists = this.warehouseOptions.some(opt => opt.value === defaultVal);
    if (exists) {
      this.confirmation.warehouseId = defaultVal;
    } else if (this.warehouseOptions.length > 0) {
      this.confirmation.warehouseId = this.warehouseOptions[0].value;
    } else {
      this.confirmation.warehouseId = defaultVal;
    }

    if (this.confirmation.warehouseId) {
      this.loadStaffOptions(this.confirmation.warehouseId);
    }
    const rawItems = (order.items || []) as (InventoryOrderItem & { variation?: Variation })[];
    this.items = rawItems.map(item => {
      const self = {
        id: item.id.toString(),
        itemId: item.id,
        variationId: item.variationId,
        productName: item.variation?.product?.name || 'Unknown Product',
        variant: item.variation?.name || 'Unknown Variant',
        sku: item.variation?.sku || 'N/A',
        unit:
          (item.variation?.product as Variation['product'] & { measurement?: string })
            ?.measurement || 'pcs',
        amount: item.expectedAmount || 0,
        supplyType: item.supply || SupplyType.GOOD,
        receivingType: ReceivingType.EXPECTED,
        good: item.received || 0,
      };
      return self as EditableOrderItem;
    });

    this.rebuildGroupedExpectedItems();
  }

  private rebuildGroupedExpectedItems(): void {
    const grouped = new Map<number, GroupedExpectedItem>();

    for (const item of this.items) {
      if (item.receivingType !== ReceivingType.EXPECTED) {
        continue;
      }

      const existing = grouped.get(item.variationId);
      if (!existing) {
        grouped.set(item.variationId, {
          key: String(item.variationId),
          variationId: item.variationId,
          productName: item.productName,
          variant: item.variant,
          sku: item.sku,
          unit: item.unit,
          expectedGood: 0,
          expectedSemiDamaged: 0,
          expectedDamaged: 0,
          receivedGood: 0,
        });
      }

      const row = grouped.get(item.variationId)!;
      if (item.supplyType === SupplyType.GOOD) {
        row.expectedGood += item.amount;
      } else if (item.supplyType === SupplyType.SEMI_DAMAGED) {
        row.expectedSemiDamaged += item.amount;
      } else if (item.supplyType === SupplyType.DAMAGED) {
        row.expectedDamaged += item.amount;
      }

      row.receivedGood += item.good;
    }

    this.groupedExpectedItems = Array.from(grouped.values());
  }

  private syncGroupedExpectedItemToRaw(grouped: GroupedExpectedItem): void {
    const expectedItems = this.items.filter(
      item =>
        item.receivingType === ReceivingType.EXPECTED && item.variationId === grouped.variationId
    );

    if (expectedItems.length === 0) {
      return;
    }

    expectedItems.forEach(item => {
      item.good = 0;
    });

    let remainingGood = grouped.receivedGood;

    const goodItem = expectedItems.find(item => item.supplyType === SupplyType.GOOD);
    const semiItem = expectedItems.find(item => item.supplyType === SupplyType.SEMI_DAMAGED);
    const damagedItem = expectedItems.find(item => item.supplyType === SupplyType.DAMAGED);

    if (goodItem) {
      const take = Math.min(remainingGood, goodItem.amount);
      goodItem.good += take;
      remainingGood -= take;
    }
    if (semiItem) {
      const take = Math.min(remainingGood, semiItem.amount);
      semiItem.good += take;
      remainingGood -= take;
    }
    if (damagedItem) {
      const take = Math.min(remainingGood, damagedItem.amount);
      damagedItem.good += take;
      remainingGood -= take;
    }

    // Allocate any excess to the first item
    const fallback = expectedItems[0];
    fallback.good += remainingGood;
  }

  onGroupedExpectedValuesChange(grouped: GroupedExpectedItem): void {
    this.syncGroupedExpectedItemToRaw(grouped);
    this.recalcTotals();
  }

  getGroupedExpectedTotal(grouped: GroupedExpectedItem): number {
    return grouped.expectedGood + grouped.expectedSemiDamaged + grouped.expectedDamaged;
  }

  getGroupedSupplyTypesLabel(grouped: GroupedExpectedItem): string {
    const labels: string[] = [];
    if (grouped.expectedGood > 0) labels.push('Good');
    if (grouped.expectedSemiDamaged > 0) labels.push('Semi Damaged');
    if (grouped.expectedDamaged > 0) labels.push('Damaged');
    return labels.join(', ') || 'N/A';
  }

  getGroupedDifference(grouped: GroupedExpectedItem): string {
    const diff = grouped.receivedGood - this.getGroupedExpectedTotal(grouped);
    return diff > 0 ? `+${diff}` : `${diff}`;
  }

  getGroupedDiffClass(grouped: GroupedExpectedItem): string {
    const diff = grouped.receivedGood - this.getGroupedExpectedTotal(grouped);
    if (diff > 0) return 'diffPositive';
    if (diff < 0) return 'diffNegative';
    return 'diffZero';
  }

  getGroupedRowClass(grouped: GroupedExpectedItem): string {
    const diff = grouped.receivedGood - this.getGroupedExpectedTotal(grouped);
    if (diff < 0) return 'rowShortage';
    if (diff > 0) return 'rowExcess';
    return '';
  }

  private getSourceLabel(order: InventoryOrder): string {
    if (order.type === InventoryOrderType.PURCHASE) {
      return 'Purchase Order';
    } else if (order.type === InventoryOrderType.RETURN) {
      return 'Customer Return';
    }
    return (
      (order.transferOrder as TransferOrder | null)?.fromWarehouse?.name ||
      order.transferOrder?.fromWarehouseId ||
      'Unknown Source'
    );
  }

  getStatusClass(status: InventoryOrderStatus): string {
    switch (status) {
      case InventoryOrderStatus.PENDING:
        return 'statusPending';
      case InventoryOrderStatus.SHIPPED:
        return 'statusForArrival';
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
      case InventoryOrderStatus.COMPLETED:
        return 'Completed';
      case InventoryOrderStatus.CANCELLED:
        return 'Cancelled';
      default:
        return status;
    }
  }

  getSupplyTypeLabel(type: SupplyType): string {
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

  getDifference(item: EditableOrderItem): string {
    const diff = item.good - item.amount;
    return diff > 0 ? `+${diff}` : `${diff}`;
  }

  getDiffClass(item: EditableOrderItem): string {
    const diff = item.good - item.amount;
    if (diff > 0) return 'diffPositive';
    if (diff < 0) return 'diffNegative';
    return 'diffZero';
  }

  getRowClass(item: EditableOrderItem): string {
    const diff = item.good - item.amount;
    if (diff < 0) return 'rowShortage';
    if (diff > 0) return 'rowExcess';
    return '';
  }

  recalcTotals(): void {
    this.clampAllDiscrepancies();
    this.totals.expected = this.items.reduce((sum, item) => sum + item.amount, 0);
    this.totals.totalReceived = this.items.reduce((sum, item) => sum + item.good, 0);
    this.buildDiscrepancies();
  }

  buildDiscrepancies(): void {
    const messages: string[] = [];

    let totalDamaged = 0;
    let totalSemiDamaged = 0;
    for (const d of this.draftDiscrepancies) {
      for (const di of d.items) {
        totalDamaged += di.damaged || 0;
        totalSemiDamaged += di.semiDamaged || 0;
      }
    }

    if (this.isTransferOrder) {
      for (const grouped of this.groupedExpectedItems) {
        const totalExpected = this.getGroupedExpectedTotal(grouped);
        const diff = grouped.receivedGood - totalExpected;
        const label = `${grouped.productName} ${grouped.variant}`;
        const unit = grouped.unit || 'pcs';
        if (diff < 0) messages.push(`${label} - ${Math.abs(diff)} ${unit} short`);
        else if (diff > 0) messages.push(`${label} - ${diff} ${unit} above`);
      }

      for (const item of this.unexpectedItems) {
        if (item.good > 0) {
          const unit = item.unit || 'pcs';
          messages.push(
            `${item.productName} ${item.variant} - ${item.good} unexpected ${unit} received`
          );
        }
      }

      // Check for discrepancies in the damaged / semi-damaged supply buckets
      const expectedDamaged = this.groupedExpectedItems.reduce((s, g) => s + g.expectedDamaged, 0);
      const expectedSemiDamaged = this.groupedExpectedItems.reduce(
        (s, g) => s + g.expectedSemiDamaged,
        0
      );
      const unexpectedDamaged = Math.max(0, totalDamaged - expectedDamaged);
      const unexpectedSemiDamaged = Math.max(0, totalSemiDamaged - expectedSemiDamaged);
      if (unexpectedDamaged > 0) messages.push(`${unexpectedDamaged} unexpected damaged units`);
      if (unexpectedSemiDamaged > 0)
        messages.push(`${unexpectedSemiDamaged} unexpected semi-damaged units`);
    } else {
      // Purchase Orders: compare each raw item against its expected amount.
      this.items.forEach(item => {
        const diff = item.good - item.amount;
        const label = `${item.productName} ${item.variant}`;
        const unit = item.unit || 'pcs';
        if (diff < 0) messages.push(`${label} - ${Math.abs(diff)} ${unit} short`);
        else if (diff > 0) messages.push(`${label} - ${diff} ${unit} above`);
      });

      if (totalDamaged > 0) messages.push(`${totalDamaged} units damaged`);
      if (totalSemiDamaged > 0) messages.push(`${totalSemiDamaged} units semi-damaged`);
    }

    this.discrepancies = messages;
  }

  onCancel(): void {
    this.confirmationService.confirm({
      header: 'Cancel Confirmation',
      message: 'Leave this page and discard the current receiving confirmation inputs?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Discard Changes',
      rejectLabel: 'Stay Here',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => this.router.navigate(['/receiving', this.orderId, 'details']),
    });
  }

  onOpenVariationSelector(): void {
    this.isVariationSelectorVisible = true;
  }

  onVariationsSelected(selected: InventoryItem[]): void {
    selected.forEach(item => {
      const selectedSupply = this.isTransferOrder
        ? (item.supply as SupplyType) || SupplyType.GOOD
        : SupplyType.GOOD;

      const exists = this.items.find(existing =>
        this.isTransferOrder
          ? existing.variationId === item.variationId && existing.supplyType === selectedSupply
          : existing.variationId === item.variationId
      );

      if (exists) {
        const supplyText = this.isTransferOrder
          ? ` (${this.getSupplyTypeLabel(selectedSupply)})`
          : '';
        this.messageService.add({
          severity: 'warn',
          summary: 'Duplicate Item',
          detail: `${item.productName}${supplyText} is already in the list.`,
        });
        return;
      }

      this.items.push({
        id: `unexpected-${item.variationId}-${Date.now()}`,
        variationId: item.variationId!,
        productName: item.productName,
        variant: item.variant,
        sku: item.sku,
        unit: item.unit,
        amount: 0,
        supplyType: selectedSupply,
        receivingType: ReceivingType.UNEXPECTED,
        good: 0,
      } as EditableOrderItem);
    });
    this.rebuildGroupedExpectedItems();
    this.recalcTotals();
  }

  removeUnexpectedItem(item: EditableOrderItem): void {
    this.items = this.items.filter(i => i.id !== item.id);

    // Cascade removal: if this variationId no longer exists in this.items, remove it from all draftDiscrepancies
    const remainingVariationIds = new Set(this.items.map(i => i.variationId));
    for (const draft of this.draftDiscrepancies) {
      draft.items = draft.items.filter(di => remainingVariationIds.has(di.variationId));
    }

    this.rebuildGroupedExpectedItems();
    this.recalcTotals();
  }

  onConfirm(): void {
    this.submitted = true;

    if (!this.order) {
      return;
    }

    if (!this.confirmation.warehouseSupervisor) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Error',
        detail: 'Please select a warehouse supervisor before confirming receipt.',
      });
      return;
    }

    if (this.isReturnOrder && !this.confirmation.warehouseId) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Error',
        detail: 'Please select a destination warehouse before confirming receipt.',
      });
      return;
    }

    // Validate discrepancy drafts
    for (let i = 0; i < this.draftDiscrepancies.length; i++) {
      const d = this.draftDiscrepancies[i];
      if (!d.reason) {
        this.messageService.add({
          severity: 'warn',
          summary: 'Discrepancy Validation',
          detail: `Discrepancy Report #${i + 1} is missing a reason. Please select one.`,
        });
        d.isCollapsed = false;
        return;
      }
      if (d.items.length === 0) {
        this.messageService.add({
          severity: 'warn',
          summary: 'Discrepancy Validation',
          detail: `Discrepancy Report #${i + 1} has no items. Add at least one affected item or remove the report.`,
        });
        d.isCollapsed = false;
        return;
      }
      const invalidItem = d.items.find(
        di => (di.semiDamaged || 0) + (di.damaged || 0) <= 0
      );
      if (invalidItem) {
        this.messageService.add({
          severity: 'error',
          summary: 'Invalid Discrepancy Quantities',
          detail: `Item "${invalidItem.productName}" in Discrepancy Report #${i + 1} has 0 reported quantities. Every listed item must have at least 1 semi-damaged or damaged quantity, or be removed.`,
        });
        d.isCollapsed = false;
        return;
      }
    }

    // Check discrepancy quantities do not exceed GOOD received quantity per variation
    for (const d of this.draftDiscrepancies) {
      for (const di of d.items) {
        const goodReceived = this.getTotalGoodReceivedForVariation(di.variationId);
        const totalDiscrepancy = this.getTotalDiscrepancyQtyForVariation(di.variationId);
        if (totalDiscrepancy > goodReceived) {
          this.messageService.add({
            severity: 'error',
            summary: 'Quantity Exceeds Received',
            detail: `Total reported quantity for "${di.productName}" across all discrepancy reports is ${totalDiscrepancy} ${di.unit}, but only ${goodReceived} ${di.unit} were received as Good stock. Please reduce the quantities.`,
          });
          d.isCollapsed = false;
          return;
        }
      }
    }

    const header = this.isPurchaseOrder
      ? 'Confirm Order Receipt'
      : this.isTransferOrder
        ? 'Confirm Transfer Receipt'
        : 'Confirm Return Receipt';

    this.confirmationService.confirm({
      header,
      message: 'Are you sure you want to confirm this receipt? Inventory will be updated.',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, Confirm',
      rejectLabel: 'Cancel',
      accept: () => {
        this.submitConfirmation();
      },
    });
  }

  getTotalGoodReceivedForVariation(variationId: number): number {
    return this.items
      .filter(i => i.variationId === variationId && (i.supplyType === SupplyType.GOOD || !i.supplyType))
      .reduce((sum, i) => sum + (i.good || 0), 0);
  }

  getTotalDiscrepancyQtyForVariation(variationId: number): number {
    let total = 0;
    for (const draft of this.draftDiscrepancies) {
      for (const di of draft.items) {
        if (di.variationId === variationId) {
          total += (di.semiDamaged || 0) + (di.damaged || 0);
        }
      }
    }
    return total;
  }

  getOtherDiscrepancyQtyForVariation(variationId: number, currentItemId?: string): number {
    let total = 0;
    for (const draft of this.draftDiscrepancies) {
      for (const di of draft.items) {
        if (di.variationId === variationId && di.id !== currentItemId) {
          total += (di.semiDamaged || 0) + (di.damaged || 0);
        }
      }
    }
    return total;
  }

  getAvailableReceivedQtyForDiscrepancy(variationId: number, currentItemId?: string): number {
    const goodReceived = this.getTotalGoodReceivedForVariation(variationId);
    const otherAllocated = this.getOtherDiscrepancyQtyForVariation(variationId, currentItemId);
    return Math.max(0, goodReceived - otherAllocated);
  }

  getMaxSemiDamaged(di: DraftDiscrepancyItem): number {
    const available = this.getAvailableReceivedQtyForDiscrepancy(di.variationId, di.id);
    const currentDamaged = di.damaged || 0;
    return Math.max(0, available - currentDamaged);
  }

  getMaxDamaged(di: DraftDiscrepancyItem): number {
    const available = this.getAvailableReceivedQtyForDiscrepancy(di.variationId, di.id);
    const currentSemiDamaged = di.semiDamaged || 0;
    return Math.max(0, available - currentSemiDamaged);
  }

  onDiscrepancyQtyChange(di: DraftDiscrepancyItem, field: 'semiDamaged' | 'damaged'): void {
    if (field === 'semiDamaged') {
      const max = this.getMaxSemiDamaged(di);
      if ((di.semiDamaged || 0) > max) {
        di.semiDamaged = max;
      } else if (di.semiDamaged === null || di.semiDamaged === undefined || di.semiDamaged < 0) {
        di.semiDamaged = 0;
      }
    } else if (field === 'damaged') {
      const max = this.getMaxDamaged(di);
      if ((di.damaged || 0) > max) {
        di.damaged = max;
      } else if (di.damaged === null || di.damaged === undefined || di.damaged < 0) {
        di.damaged = 0;
      }
    }
    this.recalcTotals();
  }

  clampAllDiscrepancies(): void {
    const variationIds = new Set<number>();
    for (const draft of this.draftDiscrepancies) {
      for (const di of draft.items) {
        variationIds.add(di.variationId);
      }
    }

    for (const varId of variationIds) {
      const maxAllowed = this.getTotalGoodReceivedForVariation(varId);
      let totalAllocated = 0;
      for (const draft of this.draftDiscrepancies) {
        for (const di of draft.items) {
          if (di.variationId === varId) {
            totalAllocated += (di.semiDamaged || 0) + (di.damaged || 0);
          }
        }
      }

      if (totalAllocated > maxAllowed) {
        let excess = totalAllocated - maxAllowed;
        for (let r = this.draftDiscrepancies.length - 1; r >= 0 && excess > 0; r--) {
          const draft = this.draftDiscrepancies[r];
          for (let i = draft.items.length - 1; i >= 0 && excess > 0; i--) {
            const item = draft.items[i];
            if (item.variationId === varId) {
              if ((item.damaged || 0) > 0) {
                const reduce = Math.min(item.damaged || 0, excess);
                item.damaged -= reduce;
                excess -= reduce;
              }
              if (excess > 0 && (item.semiDamaged || 0) > 0) {
                const reduce = Math.min(item.semiDamaged || 0, excess);
                item.semiDamaged -= reduce;
                excess -= reduce;
              }
            }
          }
        }
      }
    }
  }

  isDiscrepancyItemExceeded(di: DraftDiscrepancyItem): boolean {
    return (
      this.getTotalDiscrepancyQtyForVariation(di.variationId) >
      this.getTotalGoodReceivedForVariation(di.variationId)
    );
  }

  isDiscrepancyItemInvalid(di: DraftDiscrepancyItem): boolean {
    return this.submitted && (di.semiDamaged || 0) + (di.damaged || 0) <= 0;
  }

  private submitConfirmation(): void {
    if (!this.order) return;

    this.isLoading = true;
    const normalizedNote = this.confirmation.notes?.trim() || undefined;
    const supervisorId = this.confirmation.warehouseSupervisor?.trim() || undefined;
    const staffIds = supervisorId ? [supervisorId] : [];

    const payloadItems: ConfirmInventoryOrderItem[] = this.items.map(item => {
      const base = {
        receivedGood: item.good || null,
        receivedDamaged: null,
        receivedSemiDamaged: null,
      };

      if (item.receivingType === ReceivingType.EXPECTED) {
        return {
          ...base,
          receivingType: ReceivingType.EXPECTED,
          itemId: item.itemId!,
        } as ConfirmInventoryOrderItem;
      } else {
        return {
          ...base,
          receivingType: ReceivingType.UNEXPECTED,
          variationId: item.variationId,
        } as ConfirmInventoryOrderItem;
      }
    });

    const basePayload = {
      note: normalizedNote,
      items: payloadItems,
      staff: staffIds,
      receivedAt: this.confirmation.receivedAt ? this.confirmation.receivedAt.toISOString() : undefined,
      receivedPallets: !this.isReturnOrder && this.confirmation.receivedPallets !== null && this.confirmation.receivedPallets !== undefined
        ? Number(this.confirmation.receivedPallets)
        : undefined,
      warehouseId: this.isReturnOrder ? this.confirmation.warehouseId || undefined : undefined,
      attachmentIds: this.orderAttachmentIds.filter(id => !!id),
      discrepancies: this.draftDiscrepancies
        .filter(d => d.items.some(di => (di.semiDamaged || 0) + (di.damaged || 0) > 0))
        .map(d => ({
          pallet: !this.isReturnOrder && d.pallet !== null && d.pallet !== undefined ? Number(d.pallet) : undefined,
          reason: d.reason,
          description: d.description?.trim() || undefined,
          warehouseSupervisorId: supervisorId || d.warehouseSupervisorId || undefined,
          attachmentIds: d.attachmentIds.filter(id => !!id),
          items: d.items
            .filter(di => (di.semiDamaged || 0) + (di.damaged || 0) > 0)
            .map(di => ({
              variationId: di.variationId,
              semiDamaged: di.semiDamaged || 0,
              damaged: di.damaged || 0,
              sourceSupply: di.sourceSupply || 'good',
              status: 1,
            })),
        })),
    };

    const request$ = this.isPurchaseOrder
      ? this.purchaseOrderApi.confirm(this.order.id, basePayload as ConfirmPurchaseOrderRequest)
      : this.isTransferOrder
        ? this.transferOrderApi.confirm(this.order.id, basePayload as ConfirmTransferOrderRequest)
        : this.inventoryOrderApi.confirmReturnOrder(this.order.id, basePayload);

    const toastParam = this.isPurchaseOrder
      ? 'order-confirmed'
      : this.isTransferOrder
        ? 'transfer-confirmed'
        : 'return-confirmed';

    request$.subscribe({
      next: () => {
        this.isLoading = false;
        this.router.navigate(['/receiving'], { queryParams: { toast: toastParam } });
      },
      error: (err: unknown) => {
        this.isLoading = false;
        const errorMessage =
          (err as { error?: { message?: string } })?.error?.message || 'Failed to confirm receipt.';
        this.messageService.add({ severity: 'error', summary: 'Error', detail: errorMessage });
      },
    });
  }

  populateReasonOptions(): void {
    this.reasonOptions = Object.values(DiscrepancyReportReason).map(val => ({
      label: this.getReasonLabel(val),
      value: val,
    }));
  }

  addDraftDiscrepancy(): void {
    this.draftDiscrepancies.forEach(d => (d.isCollapsed = true));

    this.draftDiscrepancies.push({
      id: `draft-${Date.now()}`,
      reason: '',
      description: '',
      warehouseSupervisorId: this.confirmation.warehouseSupervisor || '',
      pallet: null,
      items: [],
      isCollapsed: false,
      attachmentIds: [],
      attachments: [],
    });
    this.recalcTotals();
  }

  removeDraftDiscrepancy(index: number): void {
    this.draftDiscrepancies.splice(index, 1);
    this.recalcTotals();
  }

  protected getFileType(filename: string): 'image' | 'video' | 'pdf' | 'other' {
    const ext = filename.split('.').pop()?.toLowerCase() || '';
    if (['jpg', 'jpeg', 'png', 'webp'].includes(ext)) return 'image';
    if (['mp4', 'webm', 'ogg', 'mov'].includes(ext)) return 'video';
    if (ext === 'pdf') return 'pdf';
    return 'other';
  }

  onFileSelectedForDraft(event: Event, draftIndex: number): void {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const draft = this.draftDiscrepancies[draftIndex];
    if (!draft) return;

    const rawFiles = Array.from(input.files);
    const validImageFiles: File[] = [];

    rawFiles.forEach(file => {
      if (!isImageFile(file)) {
        this.messageService.add({
          severity: 'error',
          summary: 'Invalid File Type',
          detail: `"${file.name}" is not a supported image. Only JPG, PNG, and WEBP photos are allowed.`,
        });
      } else {
        validImageFiles.push(file);
      }
    });

    if (validImageFiles.length === 0) {
      input.value = '';
      return;
    }

    if (draft.attachments.length + validImageFiles.length > 8) {
      this.messageService.add({
        severity: 'error',
        summary: 'Limit Exceeded',
        detail: 'You can upload a maximum of 8 attachments per discrepancy report.',
      });
      input.value = '';
      return;
    }

    validImageFiles.forEach(file => {
      const sizeStr = (file.size / (1024 * 1024)).toFixed(2) + ' MB';

      const att = {
        id: '',
        name: file.name,
        size: sizeStr,
        uploading: true,
        url: '',
      };

      draft.attachments.push(att);
      this.cdr.detectChanges();

      this.discrepancyReportsApi.uploadAttachment(file).subscribe({
        next: res => {
          att.uploading = false;
          att.id = res.fileId;
          att.url = res.url;
          draft.attachmentIds.push(res.fileId);
          this.cdr.detectChanges();
        },
        error: err => {
          att.uploading = false;
          draft.attachments = draft.attachments.filter(a => a !== att);
          this.messageService.add({
            severity: 'error',
            summary: 'Upload Failed',
            detail: `Failed to upload "${file.name}": ${err.error?.message || err.message}`,
          });
          this.cdr.detectChanges();
        },
      });
    });

    input.value = '';
  }

  removeAttachmentFromDraft(draftIndex: number, fileIndex: number): void {
    const draft = this.draftDiscrepancies[draftIndex];
    if (!draft) return;

    const att = draft.attachments[fileIndex];
    if (att && att.id) {
      draft.attachmentIds = draft.attachmentIds.filter(id => id !== att.id);
    }
    draft.attachments.splice(fileIndex, 1);
    this.cdr.detectChanges();
  }

  onOrderFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const rawFiles = Array.from(input.files);
    const validImageFiles: File[] = [];

    rawFiles.forEach(file => {
      if (!isImageFile(file)) {
        this.messageService.add({
          severity: 'error',
          summary: 'Invalid File Type',
          detail: `"${file.name}" is not a supported image. Only JPG, PNG, and WEBP photos are allowed.`,
        });
      } else {
        validImageFiles.push(file);
      }
    });

    if (validImageFiles.length === 0) {
      input.value = '';
      return;
    }

    if (this.orderAttachments.length + validImageFiles.length > 8) {
      this.messageService.add({
        severity: 'error',
        summary: 'Limit Exceeded',
        detail: 'You can upload a maximum of 8 attachments for this receiving order.',
      });
      input.value = '';
      return;
    }

    validImageFiles.forEach(file => {
      const sizeStr = (file.size / (1024 * 1024)).toFixed(2) + ' MB';

      const att = {
        id: '',
        name: file.name,
        size: sizeStr,
        uploading: true,
        url: '',
      };

      this.orderAttachments.push(att);
      this.cdr.detectChanges();

      this.inventoryOrderApi.uploadAttachment(file).subscribe({
        next: res => {
          att.uploading = false;
          att.id = res.fileId;
          att.url = res.url;
          this.orderAttachmentIds.push(res.fileId);
          this.cdr.detectChanges();
        },
        error: err => {
          att.uploading = false;
          this.orderAttachments = this.orderAttachments.filter(a => a !== att);
          this.messageService.add({
            severity: 'error',
            summary: 'Upload Failed',
            detail: `Failed to upload "${file.name}": ${err.error?.message || err.message}`,
          });
          this.cdr.detectChanges();
        },
      });
    });

    input.value = '';
  }

  removeOrderAttachment(event: Event, fileIndex: number): void {
    event.stopPropagation();
    const att = this.orderAttachments[fileIndex];
    if (att && att.id) {
      this.orderAttachmentIds = this.orderAttachmentIds.filter(id => id !== att.id);
    }
    this.orderAttachments.splice(fileIndex, 1);
    this.cdr.detectChanges();
  }

  previewAttachment(file: { name: string; url?: string }): void {
    if (!file.url) return;
    this.previewUrl = getImageUrl(file.url);
    this.safePreviewUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.previewUrl);
    this.previewType = this.getFileType(file.name);
    this.previewTitle = file.name || 'Attachment Preview';
    this.showPreviewModal = true;
    this.cdr.detectChanges();
  }



  get activeDiscrepancyExistingVariationIds(): number[] {
    if (this.activeDiscrepancyIndex < 0 || this.activeDiscrepancyIndex >= this.draftDiscrepancies.length) {
      return [];
    }
    return this.draftDiscrepancies[this.activeDiscrepancyIndex].items.map(i => i.variationId);
  }

  onChooseDiscrepancyItem(index: number): void {
    this.activeDiscrepancyIndex = index;
    this.showDiscrepancyItemsModal = true;
  }

  onDiscrepancyItemsSelected(selected: OrderModalItem[]): void {
    if (this.activeDiscrepancyIndex < 0 || this.activeDiscrepancyIndex >= this.draftDiscrepancies.length) {
      return;
    }
    const draft = this.draftDiscrepancies[this.activeDiscrepancyIndex];
    selected.forEach(item => {
      const exists = draft.items.some(di => di.variationId === item.variationId);
      if (!exists) {
        draft.items.push({
          id: `draft-item-${Date.now()}-${item.variationId}`,
          variationId: item.variationId,
          productName: item.productName,
          variant: item.variant || 'N/A',
          sku: item.sku,
          unit: item.unit || 'pcs',
          semiDamaged: 0,
          damaged: 0,
          sourceSupply: 'good',
        });
      }
    });
    this.recalcTotals();
  }

  removeDiscrepancyItem(discrepancyIndex: number, itemId: string): void {
    const draft = this.draftDiscrepancies[discrepancyIndex];
    draft.items = draft.items.filter(item => item.id !== itemId);
    this.recalcTotals();
  }

  getReasonLabel(reason: string | undefined): string {
    if (!reason) return '';
    const map: Record<string, string> = {
      [DiscrepancyReportReason.MISHANDLED]: 'Mishandled',
      [DiscrepancyReportReason.DAMAGED_IN_TRANSIT]: 'Damaged in Transit',
      [DiscrepancyReportReason.DAMAGED_DURING_LOADING]: 'Damaged During Loading',
      [DiscrepancyReportReason.DAMAGED_DURING_UNLOADING]: 'Damaged During Unloading',
      [DiscrepancyReportReason.DAMAGED_DURING_STORAGE]: 'Damaged During Storage',
      [DiscrepancyReportReason.FOUND_DAMAGED]: 'Found Damaged',
      [DiscrepancyReportReason.DEFECTIVE_ON_ARRIVAL]: 'Defective on Arrival',
      [DiscrepancyReportReason.PACKAGING_FAILURE]: 'Packaging Failure',
      [DiscrepancyReportReason.WATER_DAMAGE]: 'Water Damage',
      [DiscrepancyReportReason.PEST_DAMAGE]: 'Pest Damage',
      [DiscrepancyReportReason.EXPIRED]: 'Expired',
      [DiscrepancyReportReason.THEFT_OR_LOSS]: 'Theft or Loss',
      [DiscrepancyReportReason.EQUIPMENT_MALFUNCTION]: 'Equipment Malfunction',
      [DiscrepancyReportReason.OTHER]: 'Other',
    };
    return map[reason] ?? reason;
  }

  navigateToReceive(): void {
    this.router.navigate(['/receiving']);
  }
}
