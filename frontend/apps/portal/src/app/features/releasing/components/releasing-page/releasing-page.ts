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
import { MessageService } from 'primeng/api';
import { ReleasingApiService } from '../../services/releasing-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import {
  CustomerOrder,
  CustomerOrderStatus,
  Meta,
  WarehouseReleaseQueueDto,
  WarehouseReleaseQueueStatus,
  PermissionAction,
} from '@pentacore/models';
import { Subject, takeUntil } from 'rxjs';
import { AuthService } from '../../../../core/services/auth-service';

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
  ],
  providers: [MessageService],
  templateUrl: './releasing-page.html',
  styleUrl: './releasing-page.scss',
})
export class ReleasingPage implements OnInit, OnDestroy, AfterViewInit {
  private titleService = inject(Title);
  private router = inject(Router);
  private apiService = inject(ReleasingApiService);
  private warehouseApi = inject(WarehouseApiService);
  private messageService = inject(MessageService);
  private route = inject(ActivatedRoute);
  private cdr = inject(ChangeDetectorRef);
  private ngZone = inject(NgZone);
  protected authService = inject(AuthService);
  private destroy$ = new Subject<void>();
  private queueStop$ = new Subject<void>();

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
  apiError: string | null = null;
  queue: WarehouseReleaseQueueDto[] = [];

  // Queue sub-lists shown as sections within the main list
  processingOrders: WarehouseReleaseQueueDto[] = [];
  waitingOrders: WarehouseReleaseQueueDto[] = [];

  ngOnInit(): void {
    this.titleService.setTitle('Releasing | Pentacore');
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
        .pipe(takeUntil(this.destroy$))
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
    // Always restart the queue stream when warehouse changes (it feeds the section headers)
    if (this.selectedWarehouseId) {
      this.startQueueStream();
    } else {
      this.queueStop$.next();
      this.queue = [];
      this.processingOrders = [];
      this.waitingOrders = [];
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
      // First, get the initial state instantly via HTTP
      this.apiService
        .getQueue(this.selectedWarehouseId)
        .pipe(takeUntil(this.queueStop$), takeUntil(this.destroy$))
        .subscribe(queue => {
          this.updateQueueState(queue);
        });

      // Then subscribe to the real-time stream
      this.apiService
        .getQueueStream(this.selectedWarehouseId)
        .pipe(takeUntil(this.queueStop$), takeUntil(this.destroy$))
        .subscribe({
          next: queue => {
            this.ngZone.run(() => {
              this.updateQueueState(queue);
            });
          },
          error: err => {
            this.ngZone.run(() => {
              console.error('Queue Stream Error:', err);
              this.cdr.detectChanges();
            });
          },
        });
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
      this.apiService
        .getQueue(this.selectedWarehouseId)
        .pipe(takeUntil(this.destroy$))
        .subscribe(queue => {
          this.ngZone.run(() => {
            this.updateQueueState(queue);
          });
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
    this.updateUrl();
    this.refreshCurrentOrders();
  }

  onSearchClear(): void {
    this.searchQuery = '';
    this.updateUrl();
    this.refreshCurrentOrders();
  }

  setTab(tab: 'ALL' | 'FOR_RELEASE' | 'COMPLETED'): void {
    this.activeTab = tab;
    this.currentPage = 1; // Reset to page 1 when tab changes
    this.updateUrl();
    this.refreshCurrentOrders();
  }

  onProcessRelease(order: CustomerOrder): void {
    this.router.navigate(['/releasing', order.id], {
      queryParams: this.route.snapshot.queryParams,
    });
  }

  onAddToQueue(trackingId: number): void {
    if (this.selectedWarehouseId) {
      this.apiService
        .addToQueue(trackingId, this.selectedWarehouseId)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Added to Queue',
              detail: `Order ORD-${trackingId} has been added to the release queue.`,
              life: 3000,
            });
            this.refreshQueue();
            this.refreshCurrentOrders();
          },
          error: err => {
            console.error('Error adding to queue:', err);
            this.messageService.add({
              severity: 'error',
              summary: 'Failed to add to queue',
              detail: 'Please try again later.',
              life: 4000,
            });
          },
        });
    }
  }

  onBeginProcessing(queueId: number): void {
    this.apiService
      .beginProcessing(queueId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.messageService.add({
            severity: 'success',
            summary: 'Started Processing',
            detail: 'Order is now being processed.',
            life: 2000,
          });
          this.refreshQueue();
        },
        error: err => console.error('Error starting processing:', err),
      });
  }

  onCancelQueue(queueId: number): void {
    this.apiService
      .cancelQueue(queueId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.messageService.add({
            severity: 'info',
            summary: 'Removed from Queue',
            detail: 'Order has been removed from the queue.',
            life: 2000,
          });
          this.refreshQueue();
          this.refreshCurrentOrders(); // Re-show in bottom list
        },
        error: err => console.error('Error cancelling queue:', err),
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

  canAddToQueue(status: CustomerOrderStatus | string | null): boolean {
    return status === CustomerOrderStatus.FOR_PICKUP || status === CustomerOrderStatus.FOR_DELIVERY;
  }

  getFulfillmentLabel(order: CustomerOrder): string {
    const method = order.shippingMethod === 'pickup' ? 'Pick up' : 'Delivery';
    if (order.shippingMethod === 'pickup' && order.warehouse?.name) {
      return `${method} - ${order.warehouse.name}`;
    }
    return method;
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
