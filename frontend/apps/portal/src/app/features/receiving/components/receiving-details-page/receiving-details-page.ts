import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { SkeletonModule } from 'primeng/skeleton';

import { InventoryOrderApiService } from '../../services/inventory-order-api';
import { PurchaseOrderApiService } from '../../services/purchase-order-api';
import { TransferOrderApiService } from '../../services/transfer-order-api';
import { AccountsApiService } from '../../../accounts/services/accounts-api';
import { SupplierApiService } from '../../../suppliers/services/supplier-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';

import { InventoryOrder, InventoryOrderItem, InventoryOrderType, ReceivingType, Variation, PurchaseOrder, Supplier } from '@pentacore/models';
import {
  ConfirmPurchaseOrderRequest,
  ConfirmTransferOrderRequest,
  ConfirmInventoryOrderItem,
} from '@pentacore/validators';

interface OrderInfo {
  id: string;
  orderId: string;
  source: string;
  expectedArrival: string;
  itemCount: number;
  unitCount: number;
  type: 'PO' | 'TO';
}

interface FormattedVerificationItem {
  id: string;
  itemId: number;
  productName: string;
  variant: string;
  sku: string;
  expected: number;
  received: number;
  damaged: number;
  semiDamaged: number;
}

interface Totals {
  expected: number;
  received: number;
  damaged: number;
  semiDamaged: number;
  usableStock: number;
}

interface Confirmation {
  arrivalDate: Date | null;
  verificationDate: Date | null;
  assistantAdmin: string;
  warehouseSupervisor: string;
  notes: string;
}

@Component({
  selector: 'app-receiving-details-page',
  standalone: true,
  imports: [
    CommonModule,
    DatePipe,
    FormsModule,
    ButtonModule,
    InputNumberModule,
    InputTextModule,
    SelectModule,
    DatePickerModule,
    ToastModule,
    SkeletonModule,
  ],
  providers: [MessageService],
  templateUrl: './receiving-details-page.html',
  styleUrl: './receiving-details-page.scss',
})
export class ReceivingDetailsPage implements OnInit {
  private titleService = inject(Title);

  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private messageService = inject(MessageService);

  private inventoryOrderApi = inject(InventoryOrderApiService);
  private purchaseOrderApi = inject(PurchaseOrderApiService);
  private transferOrderApi = inject(TransferOrderApiService);
  private accountsApi = inject(AccountsApiService);
  private supplierApi = inject(SupplierApiService);
  private warehouseApi = inject(WarehouseApiService);

  orderId: string | null = null;
  isPurchaseOrder = true;
  isViewOnly = false;
  isLoading = false;

  submitted = false;

  order: OrderInfo | null = null;
  items: FormattedVerificationItem[] = [];

  totals: Totals = {
    expected: 0,
    received: 0,
    damaged: 0,
    semiDamaged: 0,
    usableStock: 0,
  };

  discrepancies: string[] = [];

  confirmation: Confirmation = {
    arrivalDate: null,
    verificationDate: null,
    assistantAdmin: '',
    warehouseSupervisor: '',
    notes: '',
  };

  adminOptions: { label: string; value: string }[] = [];
  supervisorOptions: { label: string; value: string }[] = [];

  get isConfirmationValid(): boolean {
    const c = this.confirmation;
    return !!(c.arrivalDate && c.verificationDate && c.assistantAdmin && c.warehouseSupervisor);
  }

  isFieldInvalid(field: keyof Confirmation): boolean {
    if (!this.submitted) return false;
    const val = this.confirmation[field];
    return !val;
  }

  ngOnInit(): void {
    this.titleService.setTitle('Receiving Details | Pentacore');
    this.orderId = this.route.snapshot.paramMap.get('id');
    this.isViewOnly = this.route.snapshot.queryParamMap.get('view') === 'true';

    this.loadStaffOptions();

    if (this.orderId) {
      this.loadOrder(this.orderId);
    }
  }

  loadStaffOptions(): void {
    this.accountsApi.getAll().subscribe({
      next: users => {
        const options = users.map(u => ({
          label: `${u.firstName} ${u.lastName}`,
          value: u.id,
        }));
        this.adminOptions = options;
        this.supervisorOptions = options;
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
    this.isLoading = true;
    this.inventoryOrderApi.get(id).subscribe({
      next: (order: InventoryOrder) => {
        this.isPurchaseOrder = order.type === InventoryOrderType.PURCHASE;

        const rawItems = (order.items || []) as (InventoryOrderItem & { variation?: Variation })[];
        this.items = rawItems.map((item) => {
          let expected = 0,
            received = 0,
            damaged = 0,
            semiDamaged = 0;
          let productName = '',
            variant = '',
            sku = '';
          const itemId = item.id;

          expected = item.expectedAmount || 0;
          received = item.received || 0;
          damaged = item.receivedDamaged || 0;
          semiDamaged = item.receivedSemiDamaged || 0;
          if (item.variation) {
            productName = item.variation.product?.name || 'Unknown Product';
            variant = item.variation.name || 'Unknown Variant';
            sku = item.variation.sku || 'N/A';
          }

          return {
            id: item.id.toString(),
            itemId: itemId,
            productName,
            variant,
            sku,
            expected,
            received,
            damaged,
            semiDamaged,
          };
        });

        this.order = {
          id: order.id,
          orderId: this.isPurchaseOrder
            ? `PO-${order.purchaseOrder?.id || order.id}`
            : `TO-${order.transferOrder?.id || order.id}`,
          source: 'Loading...',
          expectedArrival: order.expectedDeliveryDate,
          itemCount: this.items.length,
          unitCount: this.items.reduce((sum, i) => sum + i.expected, 0),
          type: this.isPurchaseOrder ? 'PO' : 'TO',
        };

        if (this.isPurchaseOrder && order.purchaseOrder) {
          /**
           * DTO gap: The PurchaseOrder DTO (purchase-order.dto.ts) declares
           * `supplierId: string` but does NOT include a nested `supplier`
           * object. The backend's `getInventoryOrder` service may preload
           * the supplier relationship, so the JSON response can contain
           * `supplier.name` at runtime. The `as any` cast bridges this
           * DTO gap. Falls back to the raw `supplierId` if the supplier
           * relationship was not preloaded.
           */
          if (this.order) this.order.source = (order.purchaseOrder as PurchaseOrder & { supplier?: Supplier }).supplier?.name || order.purchaseOrder.supplierId;
        } else if (!this.isPurchaseOrder && order.transferOrder) {
          if (this.order) this.order.source = order.transferOrder.fromWarehouse?.name || order.transferOrder.fromWarehouseId;
        } else {
          if (this.order) this.order.source = 'Unknown Source';
        }

        this.recalcTotals();
        this.isLoading = false;
      },
      error: (err) => {
        const status = err?.status;
        let detail = 'Failed to load order details.';
        if (status === 401 || status === 403) {
          detail = 'You are not authorized to view this order.';
        } else if (status === 404) {
          detail = 'Order not found.';
        } else if (status >= 500) {
          detail = 'A server error occurred. Please try again later.';
        }
        this.messageService.add({ severity: 'error', summary: 'Error', detail });
        this.isLoading = false;
      },
    });
  }

  getDifference(item: FormattedVerificationItem): string {
    const diff = item.received - item.expected;
    if (diff > 0) return `+${diff}`;
    if (diff < 0) return `${diff}`;
    return '0';
  }

  getDiffClass(item: FormattedVerificationItem): string {
    const diff = item.received - item.expected;
    if (diff > 0) return 'diffPositive';
    if (diff < 0) return 'diffNegative';
    return 'diffZero';
  }

  getRowClass(item: FormattedVerificationItem): string {
    const diff = item.received - item.expected;
    if (diff < 0) return 'rowShortage';
    if (diff > 0) return 'rowExcess';
    return '';
  }

  onReceivedChange(): void {
    this.recalcTotals();
  }

  /**
   * Aggregates display totals from item-level DTO values.
   *
   * Backend limitation: Neither InventoryOrder nor InventoryOrderItem DTOs expose
   * pre-computed totals. The InventoryOrderItem DTO only provides per-item fields:
   *   - expectedAmount: number
   *   - received: number
   *   - receivedDamaged: number
   *   - receivedSemiDamaged: number
   *
   * These reduce() calls are pure UI display aggregations of backend-provided
   * values with no additional business logic. The usableStock value is a
   * straightforward subtraction (received − damaged − semiDamaged) for display only.
   */
  recalcTotals(): void {
    this.totals.expected = this.items.reduce((s, i) => s + i.expected, 0);
    this.totals.received = this.items.reduce((s, i) => s + i.received, 0);
    this.totals.damaged = this.items.reduce((s, i) => s + i.damaged, 0);
    this.totals.semiDamaged = this.items.reduce((s, i) => s + i.semiDamaged, 0);
    this.totals.usableStock = this.totals.received - this.totals.damaged - this.totals.semiDamaged;
    this.buildDiscrepancies();
  }

  /**
   * Builds human-readable discrepancy messages from item-level DTO values.
   *
   * Backend limitation: The InventoryOrder DTO does not expose a discrepancies
   * array or summary. Messages are derived by comparing per-item `received` vs
   * `expectedAmount` DTO fields. No business rules or status logic is applied —
   * this is pure display formatting of backend-provided numeric values.
   */
  buildDiscrepancies(): void {
    const msgs: string[] = [];
    this.items.forEach(item => {
      const diff = item.received - item.expected;
      if (diff < 0)
        msgs.push(
          `${item.productName} ${item.variant} — ${Math.abs(diff)} units short of expected quantity`
        );
      else if (diff > 0)
        msgs.push(`${item.productName} ${item.variant} — ${diff} units above expected quantity`);
    });
    if (this.totals.damaged > 0)
      msgs.push(`Total of ${this.totals.damaged} units marked as damaged`);
    if (this.totals.semiDamaged > 0)
      msgs.push(`Total of ${this.totals.semiDamaged} units marked as semi damaged`);
    this.discrepancies = msgs;
  }

  onCancel(): void {
    this.router.navigate(['/receiving']);
  }

  // eslint-disable-next-line @typescript-eslint/no-empty-function
  onSave(): void {}

  onConfirm(): void {
    this.submitted = true;
    if (!this.isConfirmationValid || !this.order) return;

    this.isLoading = true;

    const payloadItems: ConfirmInventoryOrderItem[] = this.items.map(i => ({
      // Hardcoded to EXPECTED. Blind receiving is not yet supported in the current workflow.
      receivingType: ReceivingType.EXPECTED,
      itemId: i.itemId,
      receivedGood: i.received || null,
      receivedDamaged: i.damaged || null,
      receivedSemiDamaged: i.semiDamaged || null,
    }));

    if (this.isPurchaseOrder) {
      const payload: ConfirmPurchaseOrderRequest = {
        note: this.confirmation.notes,
        items: payloadItems,
        staff: [this.confirmation.assistantAdmin, this.confirmation.warehouseSupervisor],
      };
      this.purchaseOrderApi.confirm(this.order.id, payload).subscribe({
        next: () => {
          this.isLoading = false;
          this.router.navigate(['/receiving'], { queryParams: { toast: 'order-confirmed' } });
        },
        error: (err) => {
          this.isLoading = false;
          const status = err?.status;
          let detail = 'Failed to confirm purchase order.';
          if (status === 401 || status === 403) {
            detail = 'You are not authorized to confirm this order.';
          } else if (status === 422) {
            detail = err?.error?.message || 'Validation failed. Please check the form.';
          } else if (status >= 500) {
            detail = 'A server error occurred. Please try again later.';
          }
          this.messageService.add({ severity: 'error', summary: 'Error', detail });
        },
      });
    } else {
      const payload: ConfirmTransferOrderRequest = {
        note: this.confirmation.notes,
        items: payloadItems,
        staff: [this.confirmation.assistantAdmin, this.confirmation.warehouseSupervisor],
      };
      this.transferOrderApi.confirm(this.order.id, payload).subscribe({
        next: () => {
          this.isLoading = false;
          this.router.navigate(['/receiving'], { queryParams: { toast: 'transfer-confirmed' } });
        },
        error: (err) => {
          this.isLoading = false;
          const status = err?.status;
          let detail = 'Failed to confirm transfer order.';
          if (status === 401 || status === 403) {
            detail = 'You are not authorized to confirm this transfer.';
          } else if (status === 422) {
            detail = err?.error?.message || 'Validation failed. Please check the form.';
          } else if (status >= 500) {
            detail = 'A server error occurred. Please try again later.';
          }
          this.messageService.add({ severity: 'error', summary: 'Error', detail });
        },
      });
    }
  }

  navigateToReceive(): void {
    this.router.navigate(['/receiving']);
  }
}
