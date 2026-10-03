import { Title } from '@angular/platform-browser';
import {
  ChangeDetectorRef,
  Component,
  inject,
  OnDestroy,
  OnInit,
  AfterViewInit,
  NgZone,
} from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { AutoCompleteCompleteEvent, AutoCompleteModule } from 'primeng/autocomplete';
import { ToastModule } from 'primeng/toast';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { TagModule } from 'primeng/tag';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { SkeletonModule } from 'primeng/skeleton';
import { MessageModule } from 'primeng/message';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ReleasingApiService } from '../../services/releasing-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { CustomerOrdersApiService } from '../../../orders/services/customer-orders-api';
import {
  CustomerOrder,
  CustomerOrderStatus,
  CustomerOrderReleaseStatus,
  Meta,
  WarehouseReleaseQueueDto,
  WarehouseReleaseQueueStatus,
  PermissionAction,
} from '@pentacore/models';
import { Subject, takeUntil, finalize } from 'rxjs';
import { AuthService } from '../../../../core/services/auth-service';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

export interface ReleasingOrderListItem extends CustomerOrder {
  orderType?: string;
  name?: string;
}

export interface ReleasingQueueListItem extends Omit<WarehouseReleaseQueueDto, 'customerOrderTrackingId'> {
  customerOrderTrackingId?: string | number;
}

@Component({
  selector: 'app-releasing-page',
  standalone: true,
  imports: [
    CommonModule,
    DatePipe,
    FormsModule,
    ButtonModule,
    InputGroupModule,
    InputGroupAddonModule,
    InputTextModule,
    SelectModule,
    AutoCompleteModule,
    ToastModule,
    PaginatorModule,
    TagModule,
    ProgressSpinnerModule,
    SkeletonModule,
    MessageModule,
    ConfirmDialogModule,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './releasing-page.html',
  styleUrl: './releasing-page.scss',
})
export class ReleasingPage implements OnInit, OnDestroy, AfterViewInit {
  private titleService = inject(Title);
  private router = inject(Router);
  private apiService = inject(ReleasingApiService);
  private warehouseApi = inject(WarehouseApiService);
  private customerOrdersApi = inject(CustomerOrdersApiService);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private route = inject(ActivatedRoute);
  private cdr = inject(ChangeDetectorRef);
  private ngZone = inject(NgZone);
  protected authService = inject(AuthService);
  private destroy$ = new Subject<void>();
  protected readonly brandThemeService = inject(BrandThemeService);
  private queueStop$ = new Subject<void>();
  private ordersCancel$ = new Subject<void>();

  readonly PermissionAction = PermissionAction;

  searchQuery = '';
  searchSuggestions: string[] = [];
  activeTab: 'ALL' | 'FOR_RELEASE' | 'COMPLETED' = 'ALL';

  warehouseOptions: { label: string; value: string | null }[] = [
    { label: 'All Warehouses', value: null },
  ];
  selectedWarehouseId: string | null = null;

  allOrders: CustomerOrder[] = [];
  totalRecords = 0;
  currentPage = 1;
  pageSize = 5;
  loading = false;
  queueLoading = false;
  addingToQueueTrackingId: number | null = null;
  markingInTransitTrackingId: number | null = null;
  apiError: string | null = null;
  queue: WarehouseReleaseQueueDto[] = [];

  // Queue sub-lists shown as sections within the main list
  processingOrders: WarehouseReleaseQueueDto[] = [];
  waitingOrders: WarehouseReleaseQueueDto[] = [];

  ngOnInit(): void {
    this.titleService.setTitle(`Releasing | ${this.brandThemeService.companyName()}`);
    this.loadWarehouses();
    this.syncStateWithUrl();
  }

  private syncStateWithUrl(): void {
    const params = this.route.snapshot.queryParams;
    if (params['warehouseId']) {
      this.selectedWarehouseId = params['warehouseId'];
    } else if (!this.authService.isWarehouseRestricted()) {
      this.selectedWarehouseId = null;
    } else {
      const allowed = this.authService.allowedWarehouseIds();
      if (allowed && allowed.length > 0) {
        this.selectedWarehouseId = allowed[0];
      }
    }

    if (params['tab']) this.activeTab = params['tab'] as typeof this.activeTab;
    if (params['page']) this.currentPage = Number(params['page']);
    if (params['query']) this.searchQuery = params['query'];

    if (this.selectedWarehouseId) {
      this.startQueueStream();
    }
  }

  private updateUrl(): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        warehouseId: this.selectedWarehouseId,
        tab: this.activeTab,
        page: this.currentPage,
        query: this.searchQuery || null,
      },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  ngAfterViewInit(): void {
    // Defer initial list mutation until after first check to avoid NG0100 in dev mode.
    queueMicrotask(() => this.loadOrders());
  }

  ngOnDestroy(): void {
    this.ordersCancel$.next();
    this.ordersCancel$.complete();
    this.queueStop$.next();
    this.queueStop$.complete();
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadWarehouses(): void {
    this.ngZone.run(() => {
      const hasFullAccess = this.authService.hasPermission(PermissionAction.WAREHOUSE_READ);
      const warehouses$ = hasFullAccess
        ? this.warehouseApi.getAll()
        : this.warehouseApi.getMyWarehouses();

      warehouses$.pipe(takeUntil(this.destroy$)).subscribe({
        next: warehouses => {
          // getMyWarehouses() is already scoped server-side; getAll() may still need
          // client-side filtering for restricted users who somehow hold WAREHOUSE_READ
          const isRestricted = this.authService.isWarehouseRestricted();
          const allowedIds = this.authService.allowedWarehouseIds() || [];

          const filtered = hasFullAccess && isRestricted
            ? warehouses.filter(w => allowedIds.includes(w.id))
            : warehouses;

          const options = filtered.map(w => ({
            label: w.name,
            value: w.id as string,
          }));

          if (filtered.length > 1) {
            this.warehouseOptions = [{ label: 'All Warehouses', value: null }, ...options];
          } else {
            this.warehouseOptions = options;
            if (filtered.length === 1 && !this.selectedWarehouseId) {
              this.selectedWarehouseId = filtered[0].id;
              this.startQueueStream();
              this.loadOrders();
            }
          }
          this.cdr.detectChanges();
        },
        error: err => console.error('Error loading warehouses:', err),
      });
    });
  }

  loadOrders(statuses?: CustomerOrderStatus[]): void {
    this.ngZone.run(() => {
      this.ordersCancel$.next();

      const requestParams = {
        status: statuses,
        queueStatus: undefined,
        warehouseId: this.selectedWarehouseId ?? undefined,
        query: this.searchQuery || undefined,
        range: undefined,
        page: this.currentPage,
        pageSize: this.pageSize,
      };

      this.apiError = null;
      this.loading = true;
      this.cdr.detectChanges(); // Force "dimmed" state immediately

      this.apiService
        .getAll(requestParams)
        .pipe(takeUntil(this.ordersCancel$), takeUntil(this.destroy$))
        .subscribe({
          next: res => {
            this.allOrders = res.releasing;
            this.applyMeta(res.meta);
            this.loading = false;
            this.cdr.detectChanges();
          },
          error: err => {
            this.loading = false;
            this.apiError = 'Unable to load orders. Please try again or check the request filters.';
            console.error('Error loading releasing orders:', err);
            this.messageService.add({
              severity: 'error',
              summary: 'Unable to load orders',
              detail: 'Please try again or check the request filters.',
              life: 4000,
            });
            this.cdr.detectChanges();
          },
        });
    });
  }

  private applyMeta(meta: Meta): void {
    this.totalRecords = meta.total;
    this.currentPage = meta.currentPage;
    this.pageSize = meta.perPage;
    this.cdr.detectChanges();
  }

  onPageChange(event: PaginatorState): void {
    this.currentPage = (event.page ?? 0) + 1;
    this.pageSize = event.rows ?? 10;
    this.updateUrl();
    this.refreshCurrentOrders();
  }

  onWarehouseChange(): void {
    this.currentPage = 1;
    this.allOrders = [];
    this.totalRecords = 0;
    // Always restart the queue stream when warehouse changes (it feeds the section headers)
    if (this.selectedWarehouseId) {
      this.startQueueStream();
    } else {
      this.queueStop$.next();
      this.queue = [];
      this.processingOrders = [];
      this.waitingOrders = [];
      this.queueLoading = false;
    }
    this.updateUrl();
    this.refreshCurrentOrders();
  }

  onRefresh(): void {
    this.refreshCurrentOrders();
    this.refreshQueue();
  }

  private refreshCurrentOrders(): void {
    if (this.activeTab === 'ALL') {
      this.loadOrders();
    } else if (this.activeTab === 'FOR_RELEASE') {
      this.loadOrders([CustomerOrderStatus.FOR_PICKUP, CustomerOrderStatus.FOR_DELIVERY]);
    } else if (this.activeTab === 'COMPLETED') {
      this.loadOrders([
        CustomerOrderStatus.COMPLETED,
        CustomerOrderStatus.DELIVERED,
        CustomerOrderStatus.CANCELLED,
        CustomerOrderStatus.CANCEL_REQUESTED,
        CustomerOrderStatus.FOR_RETURN,
        CustomerOrderStatus.RETURNED,
        CustomerOrderStatus.PARTIALLY_RETURNED,
        CustomerOrderStatus.IN_TRANSIT,
        CustomerOrderStatus.FAILED_TRANSIT,
        CustomerOrderStatus.PARTIALLY_COMPLETED,
      ]);
    }
  }

  /** IDs of orders currently in the ACTIVE queue (processing or waiting) so we can hide them from the For Release section */
  get activeQueuedTrackingIds(): Set<number> {
    return new Set(
      this.queue
        .filter(
          q =>
            q.status === WarehouseReleaseQueueStatus.PROCESSING ||
            q.status === WarehouseReleaseQueueStatus.WAITING
        )
        .map(q => q.customerOrderTrackingId)
    );
  }

  /** Orders that are NOT currently in active queue — shown in "For Release" section */
  get forReleaseOrders(): CustomerOrder[] {
    // Backend now filters out already-queued items when a warehouse is selected,
    // so we can just return allOrders directly.
    return this.allOrders;
  }

  private startQueueStream(): void {
    this.queueStop$.next(); // Stop previous SSE stream only
    this.queue = [];
    this.processingOrders = [];
    this.waitingOrders = [];

    if (this.selectedWarehouseId) {
      this.queueLoading = true;
      // First, get the initial state instantly via HTTP
      this.apiService
        .getQueue(this.selectedWarehouseId)
        .pipe(
          finalize(() => {
            this.queueLoading = false;
            this.cdr.detectChanges();
          }),
          takeUntil(this.queueStop$),
          takeUntil(this.destroy$)
        )
        .subscribe({
          next: queue => {
            this.updateQueueState(queue);
          },
          error: () => {
            // Queue fetch error handled gracefully
          },
        });

      // Then subscribe to the real-time stream
      this.apiService
        .getQueueStream(this.selectedWarehouseId)
        .pipe(takeUntil(this.queueStop$), takeUntil(this.destroy$))
        .subscribe({
          next: queue => {
            this.ngZone.run(() => {
              this.updateQueueState(queue);
              this.queueLoading = false;
            });
          },
          error: err => {
            this.ngZone.run(() => {
              console.error('Queue Stream Error:', err);
              this.queueLoading = false;
              this.cdr.detectChanges();
            });
          },
        });
    } else {
      this.queueLoading = false;
    }
  }

  private updateQueueState(queue: WarehouseReleaseQueueDto[]): void {
    this.queue = queue;
    this.processingOrders = queue.filter(q => q.status === WarehouseReleaseQueueStatus.PROCESSING);
    this.waitingOrders = queue.filter(q => q.status === WarehouseReleaseQueueStatus.WAITING);
    this.cdr.detectChanges();
  }

  private refreshQueue(): void {
    if (this.selectedWarehouseId) {
      this.queueLoading = true;
      this.apiService
        .getQueue(this.selectedWarehouseId)
        .pipe(
          finalize(() => {
            this.queueLoading = false;
            this.cdr.detectChanges();
          }),
          takeUntil(this.destroy$)
        )
        .subscribe({
          next: queue => {
            this.ngZone.run(() => {
              this.updateQueueState(queue);
            });
          },
          error: () => {
            this.ngZone.run(() => {
              this.cdr.detectChanges();
            });
          },
        });
    }
  }

  onOpenPublicQueue(): void {
    if (this.selectedWarehouseId) {
      const url = this.router.serializeUrl(
        this.router.createUrlTree(['/releasing/public', this.selectedWarehouseId])
      );
      window.open(url, '_blank', 'menubar=no,toolbar=no,location=no,status=no');
    }
  }

  onSearch(event: AutoCompleteCompleteEvent): void {
    this.searchQuery = event.query;
    this.currentPage = 1;
    this.allOrders = [];
    this.totalRecords = 0;
    this.updateUrl();
    this.refreshCurrentOrders();
  }

  onSearchClear(): void {
    this.searchQuery = '';
    this.currentPage = 1;
    this.allOrders = [];
    this.totalRecords = 0;
    this.updateUrl();
    this.refreshCurrentOrders();
  }

  setTab(tab: 'ALL' | 'FOR_RELEASE' | 'COMPLETED'): void {
    this.activeTab = tab;
    this.currentPage = 1; // Reset to page 1 when tab changes
    this.allOrders = [];
    this.totalRecords = 0;
    this.updateUrl();
    this.refreshCurrentOrders();
  }

  onAddToQueue(trackingId: number): void {
    if (this.loading || this.queueLoading || !this.selectedWarehouseId) {
      return;
    }
    if (this.addingToQueueTrackingId !== null) {
      return;
    }

    this.addingToQueueTrackingId = trackingId;
    this.apiService
      .addToQueue(trackingId, this.selectedWarehouseId)
      .pipe(
        finalize(() => {
          this.addingToQueueTrackingId = null;
          this.cdr.markForCheck();
        }),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: () => {
          const displayId =
            String(trackingId).startsWith('TO-') || String(trackingId).startsWith('ORD-')
              ? String(trackingId)
              : `ORD-${trackingId}`;
          this.messageService.add({
            severity: 'success',
            summary: 'Added to Queue',
            detail: `Order ${displayId} has been added to the release queue.`,
            life: 3000,
          });
          this.refreshQueue();
          this.refreshCurrentOrders();
        },
        error: err => {
          console.error('Error adding to queue:', err);
          const detail =
            typeof err.error?.message === 'string'
              ? err.error.message
              : 'Please try again later.';
          this.messageService.add({
            severity: 'error',
            summary: 'Failed to add to queue',
            detail,
            life: 4000,
          });
        },
      });
  }

  onViewDetails(order: CustomerOrder): void {
    this.router.navigate(['/releasing', order.id], {
      queryParams: this.route.snapshot.queryParams,
    });
  }

  onViewDetailsById(id: string): void {
    this.router.navigate(['/releasing', id], {
      queryParams: this.route.snapshot.queryParams,
    });
  }

  isFullyReleased(order: CustomerOrder): boolean {
    if (!order.items || order.items.length === 0) {
      return !!order.releaseForms?.length;
    }
    return order.items.every(i => (i.releasedQuantity ?? 0) >= i.quantity);
  }

  isReadyForRedispatch(order: CustomerOrder): boolean {
    return order.status === CustomerOrderStatus.FOR_DELIVERY && this.isFullyReleased(order);
  }

  canRedispatchOrder(order: CustomerOrder): boolean {
    if (this.loading || this.queueLoading) {
      return false;
    }
    if (!this.selectedWarehouseId) {
      return false;
    }
    if (order.warehouseId && order.warehouseId !== this.selectedWarehouseId) {
      return false;
    }
    return this.isReadyForRedispatch(order);
  }

  canAddToQueue(status: CustomerOrderStatus | string | null): boolean {
    return (
      status === CustomerOrderStatus.FOR_PICKUP ||
      status === CustomerOrderStatus.FOR_DELIVERY ||
      status === CustomerOrderStatus.PARTIALLY_READY_FOR_PICKUP ||
      status === CustomerOrderStatus.PARTIALLY_READY_FOR_DELIVERY
    );
  }

  canAddToQueueForOrder(order: ReleasingOrderListItem | null | undefined): boolean {
    if (!order) return false;
    if (order.orderType === 'transfer') {
      return false;
    }
    if (this.loading || this.queueLoading) {
      return false;
    }
    if (!this.selectedWarehouseId) {
      return false;
    }
    if (this.activeQueuedTrackingIds.has(order.trackingIdNumber)) {
      return false;
    }
    if (order.warehouseId && order.warehouseId !== this.selectedWarehouseId) {
      return false;
    }
    if (this.isFullyReleased(order)) {
      return false;
    }
    return this.canAddToQueue(order.status);
  }

  onMarkInTransit(order: CustomerOrder): void {
    const trackingId = this.getFormattedOrderId(order);
    this.confirmationService.confirm({
      header: 'Confirm Re-Dispatch',
      message: `Set Order #${trackingId} in transit? The customer will receive an Out for Delivery notification.`,
      icon: 'pi pi-truck',
      acceptLabel: 'Set In Transit',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-primary',
      accept: () => {
        this.markingInTransitTrackingId = order.trackingIdNumber;
        this.customerOrdersApi
          .update(order.id, { status: CustomerOrderStatus.IN_TRANSIT })
          .subscribe({
            next: () => {
              this.messageService.add({
                severity: 'success',
                summary: 'Order In Transit',
                detail: `Order #${trackingId} has been set in transit.`,
              });
              this.markingInTransitTrackingId = null;
              this.loadOrders();
            },
            error: (err: { error?: { message?: string } }) => {
              this.markingInTransitTrackingId = null;
              this.messageService.add({
                severity: 'error',
                summary: 'Failed to Update Order',
                detail: err?.error?.message || 'Could not set order in transit.',
              });
            },
          });
      },
    });
  }

  getFormattedOrderId(order: ReleasingOrderListItem | null | undefined): string {
    if (!order) return '';
    if (order.orderType === 'transfer') {
      return order.trackingId || (order.trackingIdNumber != null ? String(order.trackingIdNumber) : '') || order.name || (order.id ? `TO-${order.id}` : '');
    }
    if (order.trackingId) {
      return order.trackingId;
    }
    if (order.trackingIdNumber != null) {
      const val = String(order.trackingIdNumber);
      return val.startsWith('ORD-') || val.startsWith('TO-') ? val : `ORD-${val.padStart(6, '0')}`;
    }
    return order.id ? `ORD-${order.id}` : '';
  }

  getFormattedQueueOrderId(item: ReleasingQueueListItem | null | undefined): string {
    if (!item) return '';
    const id = item.customerOrderTrackingId;
    if (!id) return '';
    const str = String(id);
    if (str.startsWith('ORD-') || str.startsWith('TO-')) {
      return str;
    }
    return `ORD-${str.padStart(6, '0')}`;
  }

  getFulfillmentLabel(order: CustomerOrder): string {
    const method = order.shippingMethod === 'pickup' ? 'Pick up' : 'Delivery';
    if (order.shippingMethod === 'pickup' && order.warehouse?.name) {
      return `${method} - ${order.warehouse.name}`;
    }
    return method;
  }

  getCompletedReleaseDate(order: CustomerOrder): string | null {
    const completedRelease = order.releaseForms
      ?.filter(
        release =>
          release.status !== CustomerOrderReleaseStatus.CANCELLED && !!release.createdAt
      )
      .slice()
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];
    return completedRelease?.createdAt ?? null;
  }

  getWarehouseName(warehouseId: string): string {
    const found = this.warehouseOptions.find(w => w.value === warehouseId);
    return found?.label ?? warehouseId;
  }

  getStatusLabel(status: string | null): string {
    if (!status) return 'Unknown';
    if (status === CustomerOrderStatus.FOR_PICKUP) return 'For Pickup';
    if (status === CustomerOrderStatus.FOR_DELIVERY) return 'For Delivery';
    if (status === CustomerOrderStatus.CANCEL_REQUESTED) return 'Cancel Requested';
    if (status === CustomerOrderStatus.CANCELLED) return 'Cancelled';
    if (status === CustomerOrderStatus.RETURNED) return 'Returned';
    if (status === CustomerOrderStatus.PARTIALLY_RETURNED) return 'Partially Returned';
    if (status === CustomerOrderStatus.PARTIALLY_COMPLETED) return 'Partially Completed';
    if (status === CustomerOrderStatus.IN_TRANSIT) return 'In Transit';
    if (status === CustomerOrderStatus.DELIVERED) return 'Delivered';
    if (status === CustomerOrderStatus.FAILED_TRANSIT) return 'Failed Transit';
    return 'Completed';
  }

  getStatusClass(status: string | null): string {
    if (!status) return 'status-unknown';
    if (status === CustomerOrderStatus.IN_TRANSIT) {
      return 'status-in-transit';
    }
    if (status === CustomerOrderStatus.FOR_PICKUP || status === CustomerOrderStatus.FOR_DELIVERY) {
      return 'status-processing';
    }
    if (status === CustomerOrderStatus.PENDING || status === CustomerOrderStatus.PENDING_PAYMENT) {
      return 'status-pending';
    }
    if (
      status === CustomerOrderStatus.CANCEL_REQUESTED ||
      status === CustomerOrderStatus.CANCELLED ||
      status === CustomerOrderStatus.RETURNED ||
      status === CustomerOrderStatus.PARTIALLY_RETURNED ||
      status === CustomerOrderStatus.FAILED_TRANSIT
    ) {
      return 'status-cancelled';
    }
    return 'status-completed';
  }

  getDotClass(status: string | null): string {
    if (!status) return 'dot-grey';
    if (status === CustomerOrderStatus.IN_TRANSIT) {
      return 'dot-orange';
    }
    if (status === CustomerOrderStatus.FOR_PICKUP || status === CustomerOrderStatus.FOR_DELIVERY) {
      return 'dot-yellow';
    }
    if (status === CustomerOrderStatus.PENDING || status === CustomerOrderStatus.PENDING_PAYMENT) {
      return 'dot-blue';
    }
    if (
      status === CustomerOrderStatus.CANCEL_REQUESTED ||
      status === CustomerOrderStatus.CANCELLED ||
      status === CustomerOrderStatus.RETURNED ||
      status === CustomerOrderStatus.PARTIALLY_RETURNED ||
      status === CustomerOrderStatus.FAILED_TRANSIT
    ) {
      return 'dot-red';
    }
    return 'dot-green';
  }
}
