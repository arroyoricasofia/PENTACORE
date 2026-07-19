import { Title } from '@angular/platform-browser';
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

import { InventoryOrderApiService } from '../../services/inventory-order-api';
import { PurchaseOrderApiService } from '../../services/purchase-order-api';
import { TransferOrderApiService } from '../../services/transfer-order-api';
import { AccountsApiService } from '../../../accounts/services/accounts-api';
import { AuthService } from '../../../../core/services/auth-service';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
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
} from '@pentacore/models';
import {
  SelectFromInventoryModal,
  InventoryItem,
} from '../select-from-inventory-modal/select-from-inventory-modal';
import {
  ConfirmInventoryOrderItem,
  ConfirmPurchaseOrderRequest,
  ConfirmTransferOrderRequest,
} from '@pentacore/validators';
import { finalize, timeout } from 'rxjs';

type OrderMode = 'PO' | 'TO' | 'RET';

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
  good: number;
  damaged: number;
  semiDamaged: number;
  readonly totalReceived: number;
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
  receivedSemiDamaged: number;
  receivedDamaged: number;
}

interface Totals {
  expected: number;
  good: number;
  damaged: number;
  semiDamaged: number;
  totalReceived: number;
}

interface Confirmation {
  warehouseSupervisor: string;
  notes: string;
  warehouseId: string;
  receivedPallets: number | null;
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
  ],
  providers: [MessageService],
  templateUrl: './receiving-confirm-page.html',
  styleUrl: './receiving-confirm-page.scss',
})
export class ReceivingConfirmPage implements OnInit {
  private titleService = inject(Title);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

  private inventoryOrderApi = inject(InventoryOrderApiService);
  private purchaseOrderApi = inject(PurchaseOrderApiService);
  private transferOrderApi = inject(TransferOrderApiService);
  private accountsApi = inject(AccountsApiService);
  private warehouseApi = inject(WarehouseApiService);
  private cdr = inject(ChangeDetectorRef);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;
  readonly OrderStatus = InventoryOrderStatus;
  readonly ReceivingType = ReceivingType;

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
    good: 0,
    damaged: 0,
    semiDamaged: 0,
    totalReceived: 0,
  };

  discrepancies: string[] = [];

  confirmation: Confirmation = {
    warehouseSupervisor: '',
    notes: '',
    warehouseId: '',
    receivedPallets: null,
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

  get statusLabel(): string {
    if (!this.order) return '';
    return this.getStatusLabel(this.order.status);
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
    this.titleService.setTitle('Confirm Receiving | Pentacore');
    this.orderId = this.route.snapshot.paramMap.get('id');

    this.loadStaffOptions();
    this.loadWarehouseOptions();

    if (this.orderId) {
      this.loadOrder(this.orderId);
    }
  }

  loadStaffOptions(): void {
    this.accountsApi.getAll().subscribe({
      next: users => {
        this.supervisorOptions = users.map(u => ({
          label: `${u.firstName} ${u.lastName}`,
          value: u.id,
        }));
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load staff options',
        });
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
    this.confirmation.receivedPallets = order.expectedPallets ?? null;

    const defaultVal = order.warehouseId;
    const exists = this.warehouseOptions.some(opt => opt.value === defaultVal);
    if (exists) {
      this.confirmation.warehouseId = defaultVal;
    } else if (this.warehouseOptions.length > 0) {
      this.confirmation.warehouseId = this.warehouseOptions[0].value;
    } else {
      this.confirmation.warehouseId = defaultVal;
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
        damaged: item.receivedDamaged || 0,
        semiDamaged: item.receivedSemiDamaged || 0,
        get totalReceived(): number {
          return this.good + this.damaged + this.semiDamaged;
        },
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
          receivedSemiDamaged: 0,
          receivedDamaged: 0,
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
      row.receivedSemiDamaged += item.semiDamaged;
      row.receivedDamaged += item.damaged;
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
      item.semiDamaged = 0;
      item.damaged = 0;
    });

    let remainingGood = grouped.receivedGood;
    let remainingSemi = grouped.receivedSemiDamaged;
    let remainingDamaged = grouped.receivedDamaged;

    const goodItem = expectedItems.find(item => item.supplyType === SupplyType.GOOD);
    const semiItem = expectedItems.find(item => item.supplyType === SupplyType.SEMI_DAMAGED);
    const damagedItem = expectedItems.find(item => item.supplyType === SupplyType.DAMAGED);

    if (goodItem) {
      const take = Math.min(remainingGood, goodItem.amount);
      goodItem.good += take;
      remainingGood -= take;
    }
    if (semiItem) {
      const take = Math.min(remainingSemi, semiItem.amount);
      semiItem.semiDamaged += take;
      remainingSemi -= take;
    }
    if (damagedItem) {
      const take = Math.min(remainingDamaged, damagedItem.amount);
      damagedItem.damaged += take;
      remainingDamaged -= take;
    }

    for (const item of expectedItems) {
      let capacity = Math.max(0, item.amount - item.totalReceived);

      if (capacity > 0 && remainingGood > 0) {
        const take = Math.min(remainingGood, capacity);
        item.good += take;
        remainingGood -= take;
        capacity -= take;
      }
      if (capacity > 0 && remainingSemi > 0) {
        const take = Math.min(remainingSemi, capacity);
        item.semiDamaged += take;
        remainingSemi -= take;
        capacity -= take;
      }
      if (capacity > 0 && remainingDamaged > 0) {
        const take = Math.min(remainingDamaged, capacity);
        item.damaged += take;
        remainingDamaged -= take;
        capacity -= take;
      }
    }

    const fallback = expectedItems[0];
    fallback.good += remainingGood;
    fallback.semiDamaged += remainingSemi;
    fallback.damaged += remainingDamaged;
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

  getGroupedTotalReceived(grouped: GroupedExpectedItem): number {
    return grouped.receivedGood + grouped.receivedSemiDamaged + grouped.receivedDamaged;
  }

  getGroupedDifference(grouped: GroupedExpectedItem): string {
    const diff = this.getGroupedTotalReceived(grouped) - this.getGroupedExpectedTotal(grouped);
    return diff > 0 ? `+${diff}` : `${diff}`;
  }

  getGroupedDiffClass(grouped: GroupedExpectedItem): string {
    const diff = this.getGroupedTotalReceived(grouped) - this.getGroupedExpectedTotal(grouped);
    if (diff > 0) return 'diffPositive';
    if (diff < 0) return 'diffNegative';
    return 'diffZero';
  }

  getGroupedRowClass(grouped: GroupedExpectedItem): string {
    const diff = this.getGroupedTotalReceived(grouped) - this.getGroupedExpectedTotal(grouped);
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
    const diff = item.totalReceived - item.amount;
    return diff > 0 ? `+${diff}` : `${diff}`;
  }

  getDiffClass(item: EditableOrderItem): string {
    const diff = item.totalReceived - item.amount;
    if (diff > 0) return 'diffPositive';
    if (diff < 0) return 'diffNegative';
    return 'diffZero';
  }

  getRowClass(item: EditableOrderItem): string {
    const diff = item.totalReceived - item.amount;
    if (diff < 0) return 'rowShortage';
    if (diff > 0) return 'rowExcess';
    return '';
  }

  recalcTotals(): void {
    this.totals.expected = this.items.reduce((sum, item) => sum + item.amount, 0);
    this.totals.good = this.items.reduce((sum, item) => sum + item.good, 0);
    this.totals.damaged = this.items.reduce((sum, item) => sum + item.damaged, 0);
    this.totals.semiDamaged = this.items.reduce((sum, item) => sum + item.semiDamaged, 0);
    this.totals.totalReceived = this.totals.good + this.totals.damaged + this.totals.semiDamaged;
    this.buildDiscrepancies();
  }

  buildDiscrepancies(): void {
    const messages: string[] = [];

    if (this.isTransferOrder) {
      // For Transfer Orders, use the grouped expected rows so that the
      // comparison is total-received vs total-expected (regardless of supply
      // bucket). Per-bucket discrepancies are already visible in the table.
      for (const grouped of this.groupedExpectedItems) {
        const totalExpected = this.getGroupedExpectedTotal(grouped);
        const totalReceived = this.getGroupedTotalReceived(grouped);
        const diff = totalReceived - totalExpected;
        const label = `${grouped.productName} ${grouped.variant}`;
        const unit = grouped.unit || 'pcs';
        if (diff < 0) messages.push(`${label} - ${Math.abs(diff)} ${unit} short`);
        else if (diff > 0) messages.push(`${label} - ${diff} ${unit} above`);
      }

      for (const item of this.unexpectedItems) {
        const totalReceived = item.totalReceived;
        if (totalReceived > 0) {
          const unit = item.unit || 'pcs';
          messages.push(
            `${item.productName} ${item.variant} - ${totalReceived} unexpected ${unit} received`
          );
        }
      }

      // For Transfer Orders only flag damage that EXCEEDS what was expected
      // in the damaged / semi-damaged supply buckets.
      const expectedDamaged = this.groupedExpectedItems.reduce((s, g) => s + g.expectedDamaged, 0);
      const expectedSemiDamaged = this.groupedExpectedItems.reduce(
        (s, g) => s + g.expectedSemiDamaged,
        0
      );
      const unexpectedDamaged = Math.max(0, this.totals.damaged - expectedDamaged);
      const unexpectedSemiDamaged = Math.max(0, this.totals.semiDamaged - expectedSemiDamaged);
      if (unexpectedDamaged > 0) messages.push(`${unexpectedDamaged} unexpected damaged units`);
      if (unexpectedSemiDamaged > 0)
        messages.push(`${unexpectedSemiDamaged} unexpected semi-damaged units`);
    } else {
      // Purchase Orders: compare each raw item against its expected amount.
      this.items.forEach(item => {
        const diff = item.totalReceived - item.amount;
        const label = `${item.productName} ${item.variant}`;
        const unit = item.unit || 'pcs';
        if (diff < 0) messages.push(`${label} - ${Math.abs(diff)} ${unit} short`);
        else if (diff > 0) messages.push(`${label} - ${diff} ${unit} above`);
      });
      // For Purchase Orders any damaged stock is a discrepancy.
      if (this.totals.good > 0) {
        const unit = this.items[0]?.unit || 'pcs';
        if (this.totals.damaged > 0) messages.push(`${this.totals.damaged} ${unit} damaged`);
        if (this.totals.semiDamaged > 0)
          messages.push(`${this.totals.semiDamaged} ${unit} semi-damaged`);
      } else {
        if (this.totals.damaged > 0) messages.push(`${this.totals.damaged} units damaged`);
        if (this.totals.semiDamaged > 0)
          messages.push(`${this.totals.semiDamaged} units semi-damaged`);
      }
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
        damaged: 0,
        semiDamaged: 0,
        get totalReceived(): number {
          return this.good + this.damaged + this.semiDamaged;
        },
      } as EditableOrderItem);
    });
    this.rebuildGroupedExpectedItems();
    this.recalcTotals();
  }

  removeUnexpectedItem(item: EditableOrderItem): void {
    this.items = this.items.filter(i => i.id !== item.id);
    this.rebuildGroupedExpectedItems();
    this.recalcTotals();
  }

  onConfirm(): void {
    this.submitted = true;
    if (!this.isConfirmationValid || !this.order) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Error',
        detail: 'Please select a warehouse supervisor before confirming receipt.',
      });
      return;
    }

    const header = this.isPurchaseOrder
      ? 'Confirm Order Receipt'
      : this.isTransferOrder
        ? 'Confirm Transfer Receipt'
        : 'Confirm Customer Return';

    const message = this.isPurchaseOrder
      ? 'Confirm receipt of this purchase order? This will finalize the receiving record.'
      : this.isTransferOrder
        ? 'Confirm receipt of this transfer order? This will finalize the receiving record.'
        : 'Confirm receipt of this customer return? This will finalize the receiving record.';

    const acceptLabel = this.isPurchaseOrder
      ? 'Confirm Order'
      : this.isTransferOrder
        ? 'Confirm Transfer'
        : 'Confirm Return';

    this.confirmationService.confirm({
      header,
      message,
      icon: 'pi pi-check-circle',
      acceptLabel,
      rejectLabel: 'Review Again',
      acceptButtonStyleClass: 'p-button-primary',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => this.submitConfirmation(),
    });
  }

  private submitConfirmation(): void {
    if (!this.order) {
      return;
    }

    this.isLoading = true;
    const payloadItems: ConfirmInventoryOrderItem[] = this.items.map(item => {
      const base = {
        receivedGood: item.good || null,
        receivedDamaged: item.damaged || null,
        receivedSemiDamaged: item.semiDamaged || null,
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

    const staffIds = [this.confirmation.warehouseSupervisor].filter(
      (staffId): staffId is string => staffId.trim().length > 0
    );

    const normalizedNote = this.confirmation.notes?.trim()
      ? this.confirmation.notes.trim()
      : undefined;

    const basePayload = {
      note: normalizedNote,
      items: payloadItems,
      staff: staffIds,
      receivedPallets: this.confirmation.receivedPallets !== null ? Number(this.confirmation.receivedPallets) : null,
      warehouseId: this.isReturnOrder ? this.confirmation.warehouseId : undefined,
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

  navigateToReceive(): void {
    this.router.navigate(['/receiving']);
  }
}
