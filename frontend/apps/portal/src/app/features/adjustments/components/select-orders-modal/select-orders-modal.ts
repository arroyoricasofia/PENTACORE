import { Title } from '@angular/platform-browser';
import { CommonModule, DatePipe } from '@angular/common';
import {
  Component,
  EventEmitter,
  Input,
  Output,
  OnInit,
  OnDestroy,
  OnChanges,
  SimpleChanges,
  inject,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { AddedAttachment } from '../add-attachments-modal/add-attachments-modal';
import { InventoryOrderApiService } from '../../../receiving/services/inventory-order-api';
import { InventoryOrder, InventoryOrderStatus, InventoryOrderType } from '@pentacore/models';
import { InventoryOrderIndexRequestRaw } from '@pentacore/validators';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { Subject, takeUntil } from 'rxjs';

export interface SelectableOrder {
  id: string;
  type: string;
  date: string;
  warehouse: string;
  status: string;
}

type TabValue = 'all' | InventoryOrderType;

interface OrderTab {
  label: string;
  value: TabValue;
}

/**
 * Maps InventoryOrderType enum values to display labels.
 *
 * BACKEND LIMITATION — No Shared Pipe: The `shared/pipes/` directory contains
 * only `.gitkeep` — no shared pipe exists in the portal codebase for
 * InventoryOrderType-to-label mapping. The `InventoryOrderType` enum at
 * `packages/models/` exposes only raw slugs ('purchase', 'transfer').
 * This local function is a temporary UI concern until a shared
 * `InventoryOrderTypePipe` is created in `shared/pipes/`.
 */
function getTypeLabel(type: InventoryOrderType): string {
  switch (type) {
    case InventoryOrderType.PURCHASE:
      return 'Purchase Orders';
    case InventoryOrderType.TRANSFER:
      return 'Transfer Orders';
    default:
      return type;
  }
}

/**
 * Maps InventoryOrderStatus enum values to display labels.
 *
 * BACKEND LIMITATION — No Shared Pipe: The `shared/pipes/` directory contains
 * only `.gitkeep` — no shared pipe exists in the portal codebase for
 * InventoryOrderStatus-to-label mapping. The `InventoryOrderStatus` enum at
 * `packages/models/` exposes only raw slugs ('shipped', 'completed', etc.).
 * This local function is a temporary UI concern until a shared
 * `InventoryOrderStatusPipe` is created in `shared/pipes/`.
 */
function getStatusLabel(status: InventoryOrderStatus): string {
  switch (status) {
    case InventoryOrderStatus.SHIPPED:
      return 'For Arrival';
    case InventoryOrderStatus.COMPLETED:
      return 'Completed';
    case InventoryOrderStatus.CANCELLED:
      return 'Cancelled';
    case InventoryOrderStatus.PENDING:
      return 'Pending';
    default:
      return status;
  }
}

@Component({
  selector: 'app-select-orders-modal',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    ButtonModule,
    InputTextModule,
    ProgressSpinnerModule,
    ToastModule,
  ],
  templateUrl: './select-orders-modal.html',
  styleUrl: './select-orders-modal.scss',
  providers: [DatePipe, MessageService],
})
export class SelectOrdersModal implements OnInit, OnDestroy, OnChanges {
  private titleService = inject(Title);

  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() ordersSelected = new EventEmitter<AddedAttachment[]>();

  private apiService = inject(InventoryOrderApiService);
  private datePipe = inject(DatePipe);
  private messageService = inject(MessageService);
  private destroy$ = new Subject<void>();

  isLoading = false;
  searchQuery = '';
  activeTab: TabValue = 'all';
  selectedOrders: SelectableOrder[] = [];

  /** Tabs derived from InventoryOrderType enum */
  tabs: OrderTab[] = [
    { label: 'All Orders', value: 'all' },
    ...Object.values(InventoryOrderType).map(type => ({
      label: getTypeLabel(type),
      value: type as TabValue,
    })),
  ];

  allOrders: SelectableOrder[] = [];
  filteredOrders: SelectableOrder[] = [];

  ngOnInit(): void {
    this.titleService.setTitle('Select Orders | Pentacore');
    if (this.visible) {
      this.loadOrders();
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible'] && changes['visible'].currentValue === true) {
      this.loadOrders();
    }
  }

  loadOrders(): void {
    this.isLoading = true;

    const params: InventoryOrderIndexRequestRaw = { page: 1 };

    // Delegate type filtering to the backend
    if (this.activeTab !== 'all') {
      params.type = this.activeTab as InventoryOrderType;
    }

    this.apiService
      .getAll(params)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: response => {
          this.allOrders = response.orders.map((o: InventoryOrder) => ({
            id: o.id,
            type: o.type === InventoryOrderType.PURCHASE ? 'Purchase Order' : 'Transfer Order',
            date: o.createdAt ? this.datePipe.transform(o.createdAt, 'MMMM d, y') || '' : '',
            warehouse: o.warehouse?.name || 'Unknown Warehouse',
            status: getStatusLabel(o.status),
          }));
          this.applySearch();
          this.isLoading = false;
        },
        error: () => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to load orders.',
            life: 4000,
          });
          this.isLoading = false;
        },
      });
  }

  setTab(tab: TabValue): void {
    this.activeTab = tab;
    this.loadOrders(); // Re-fetch from backend with new type filter
  }

  /**
   * BACKEND LIMITATION — Client-Side Search Workaround:
   *
   * The `InventoryOrderIndexRequestRawSchema` validator at
   * `packages/validators/src/inventory_order/inventory_order_index_request.validator.ts`
   * only accepts `page`, `type`, `status`, `warehouse_id`, `from`, and `to`
   * query parameters. It does NOT support a `query` or `search` parameter,
   * and the `InventoryOrdersController.index()` method does not implement
   * text search. This client-side filter searches only within the current
   * page of results by order ID (a field on the `InventoryOrder` DTO).
   *
   * RECOMMENDED BACKEND WORK: Add a `query` parameter to the
   * `InventoryOrderIndexRequestRawSchema` and implement server-side search
   * in `InventoryOrdersService`.
   */
  applySearch(): void {
    const q = this.searchQuery.toLowerCase().trim();
    if (!q) {
      this.filteredOrders = this.allOrders;
      return;
    }
    this.filteredOrders = this.allOrders.filter(o => o.id.toLowerCase().includes(q));
  }

  isSelected(id: string): boolean {
    return this.selectedOrders.some(o => o.id === id);
  }

  toggleOrder(order: SelectableOrder): void {
    if (this.isSelected(order.id)) {
      this.selectedOrders = this.selectedOrders.filter(o => o.id !== order.id);
    } else {
      this.selectedOrders = [...this.selectedOrders, order];
    }
  }

  getStatusClass(status: string): string {
    switch (status) {
      case 'For Arrival':
        return 'chipGreen';
      case 'Completed':
        return 'chipGrey';
      case 'Cancelled':
        return 'chipRed';
      case 'Pending':
        return 'chipYellow';
      default:
        return 'chipGrey';
    }
  }

  getDotClass(status: string): string {
    switch (status) {
      case 'For Arrival':
        return 'dotGreen';
      case 'Completed':
        return 'dotGrey';
      case 'Cancelled':
        return 'dotRed';
      case 'Pending':
        return 'dotYellow';
      default:
        return 'dotGrey';
    }
  }

  onAttach(): void {
    const attachments: AddedAttachment[] = this.selectedOrders.map(o => ({
      name: o.id,
      meta: 'Order ID:',
      type: 'order',
      orderId: o.id,
    }));
    this.ordersSelected.emit(attachments);
    this.close();
  }

  onCancel(): void {
    this.close();
  }

  close(): void {
    this.searchQuery = '';
    this.activeTab = 'all';
    this.selectedOrders = [];
    this.filteredOrders = [];
    this.visibleChange.emit(false);
  }
}
