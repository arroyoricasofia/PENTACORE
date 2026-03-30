import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { SkeletonModule } from 'primeng/skeleton';
import { TagModule } from 'primeng/tag';

import { InventoryOrderApiService } from '../../services/inventory-order-api';
import { PurchaseOrderApiService } from '../../services/purchase-order-api';
import { TransferOrderApiService } from '../../services/transfer-order-api';
import { AccountsApiService } from '../../../accounts/services/accounts-api';
import {
  InventoryOrder,
  InventoryOrderItem,
  InventoryOrderStatus,
  InventoryOrderType,
  ReceivingType,
  TransferOrder,
  Variation,
} from '@pentacore/models';
import { SelectFromInventoryModal, InventoryItem } from '../select-from-inventory-modal/select-from-inventory-modal';
import {
  ConfirmInventoryOrderItem,
  ConfirmPurchaseOrderRequest,
  ConfirmTransferOrderRequest,
} from '@pentacore/validators';
import { finalize, timeout } from 'rxjs';

type OrderMode = 'PO' | 'TO';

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
  receivingType: ReceivingType;
  good: number;
  damaged: number;
  semiDamaged: number;
  readonly totalReceived: number;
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
  private messageService = inject(MessageService);

  private inventoryOrderApi = inject(InventoryOrderApiService);
  private purchaseOrderApi = inject(PurchaseOrderApiService);
  private transferOrderApi = inject(TransferOrderApiService);
  private accountsApi = inject(AccountsApiService);
  private cdr = inject(ChangeDetectorRef);

  readonly OrderStatus = InventoryOrderStatus;
  readonly ReceivingType = ReceivingType;

  orderId: string | null = null;
  isLoading = false;
  loadError: string | null = null;
  submitted = false;

  order: OrderInfo | null = null;
  items: EditableOrderItem[] = [];

  supervisorOptions: SelectOption[] = [];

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
  };

  isVariationSelectorVisible = false;

  get isPurchaseOrder(): boolean {
    return this.order?.mode === 'PO';
  }

  get statusLabel(): string {
    if (!this.order) return '';
    return this.getStatusLabel(this.order.status);
  }

  get isConfirmationValid(): boolean {
    return !!this.confirmation.warehouseSupervisor;
  }

  ngOnInit(): void {
    this.titleService.setTitle('Confirm Receiving | Pentacore');
    this.orderId = this.route.snapshot.paramMap.get('id');

    this.loadStaffOptions();

    if (this.orderId) {
      this.loadOrder(this.orderId);
    }
  }

  loadStaffOptions(): void {
    this.accountsApi.getAll().subscribe({
      next: (users) => {
        this.supervisorOptions = users.map((u) => ({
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
          if (order.status === InventoryOrderStatus.COMPLETED || order.status === InventoryOrderStatus.CANCELLED) {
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
        error: (_err) => {
          this.order = null;
          this.loadError = 'Failed to load order for confirmation.';
          this.cdr.detectChanges();
        },
      });
  }

  private mapOrder(order: InventoryOrder): void {
    const mode: OrderMode = order.type === InventoryOrderType.PURCHASE ? 'PO' : 'TO';
    const source = this.getSourceLabel(order);

    this.order = {
      id: order.id,
      mode,
      source,
      warehouseId: order.warehouseId,
      status: order.status,
      name: order.name,
    };

    const rawItems = (order.items || []) as (InventoryOrderItem & { variation?: Variation })[];
    this.items = rawItems.map((item) => {
      const self = {
        id: item.id.toString(),
        itemId: item.id,
        variationId: item.variationId,
        productName: item.variation?.product?.name || 'Unknown Product',
        variant: item.variation?.name || 'Unknown Variant',
        sku: item.variation?.sku || 'N/A',
        unit: (item.variation?.product as Variation['product'] & { measurement?: string })?.measurement || 'Units',
        amount: item.expectedAmount || 0,
        receivingType: ReceivingType.EXPECTED,
        good: item.received || 0,
        damaged: item.receivedDamaged || 0,
        semiDamaged: item.receivedSemiDamaged || 0,
        get totalReceived(): number {
          return this.good + this.damaged + this.semiDamaged;
        }
      };
      return self as EditableOrderItem;
    });
  }

  private getSourceLabel(order: InventoryOrder): string {
    if (order.type === InventoryOrderType.PURCHASE) {
      return 'Purchase Order';
    }
    return (
      (order.transferOrder as TransferOrder | null)?.fromWarehouse?.name ||
      order.transferOrder?.fromWarehouseId ||
      'Unknown Source'
    );
  }

  getStatusClass(status: InventoryOrderStatus): string {
    switch (status) {
      case InventoryOrderStatus.PENDING: return 'statusPending';
      case InventoryOrderStatus.SHIPPED: return 'statusForArrival';
      case InventoryOrderStatus.COMPLETED: return 'statusCompleted';
      case InventoryOrderStatus.CANCELLED: return 'statusCancelled';
      default: return 'statusPending';
    }
  }

  getStatusLabel(status: InventoryOrderStatus): string {
    switch (status) {
      case InventoryOrderStatus.PENDING: return 'Pending';
      case InventoryOrderStatus.SHIPPED: return 'For Arrival';
      case InventoryOrderStatus.COMPLETED: return 'Completed';
      case InventoryOrderStatus.CANCELLED: return 'Cancelled';
      default: return status;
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
    this.items.forEach((item) => {
      const diff = item.totalReceived - item.amount;
      if (diff < 0) messages.push(`${item.productName} ${item.variant} - ${Math.abs(diff)} units short`);
      else if (diff > 0) messages.push(`${item.productName} ${item.variant} - ${diff} units above`);
    });
    if (this.totals.damaged > 0) messages.push(`${this.totals.damaged} units damaged`);
    if (this.totals.semiDamaged > 0) messages.push(`${this.totals.semiDamaged} units semi damaged`);
    this.discrepancies = messages;
  }

  onCancel(): void {
    this.router.navigate(['/receiving', this.orderId, 'details']);
  }

  onOpenVariationSelector(): void {
    this.isVariationSelectorVisible = true;
  }

  onVariationsSelected(selected: InventoryItem[]): void {
    selected.forEach(item => {
      const exists = this.items.find(i => i.variationId === item.variationId);
      if (exists) {
        this.messageService.add({
          severity: 'warn',
          summary: 'Duplicate Item',
          detail: `${item.productName} is already in the list.`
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
        receivingType: ReceivingType.UNEXPECTED,
        good: 0,
        damaged: 0,
        semiDamaged: 0,
        get totalReceived(): number {
          return this.good + this.damaged + this.semiDamaged;
        }
      } as EditableOrderItem);
    });
    this.recalcTotals();
  }

  removeUnexpectedItem(item: EditableOrderItem): void {
    this.items = this.items.filter(i => i.id !== item.id);
    this.recalcTotals();
  }

  onConfirm(): void {
    this.submitted = true;
    if (!this.isConfirmationValid || !this.order) return;

    this.isLoading = true;
    const payloadItems: ConfirmInventoryOrderItem[] = this.items.map((item) => {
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

    const basePayload = {
      note: this.confirmation.notes,
      items: payloadItems,
      staff: [this.confirmation.warehouseSupervisor],
    };

    const request$ = this.isPurchaseOrder 
      ? this.purchaseOrderApi.confirm(this.order.id, basePayload as ConfirmPurchaseOrderRequest)
      : this.transferOrderApi.confirm(this.order.id, basePayload as ConfirmTransferOrderRequest);

    request$.subscribe({
      next: () => {
        this.isLoading = false;
        this.router.navigate(['/receiving'], { queryParams: { toast: this.isPurchaseOrder ? 'order-confirmed' : 'transfer-confirmed' } });
      },
      error: (err: unknown) => {
        this.isLoading = false;
        const errorMessage = (err as { error?: { message?: string } })?.error?.message || 'Failed to confirm receipt.';
        this.messageService.add({ severity: 'error', summary: 'Error', detail: errorMessage });
      },
    });
  }

  navigateToReceive(): void {
    this.router.navigate(['/receiving']);
  }
}
