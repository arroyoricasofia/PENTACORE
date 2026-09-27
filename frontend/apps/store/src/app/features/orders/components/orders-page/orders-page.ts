import { Component, inject, OnInit, ChangeDetectorRef, effect, untracked, PLATFORM_ID, HostListener } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { SkeletonModule } from 'primeng/skeleton';
import { ConfirmationService, MessageService } from 'primeng/api';
import { OrdersApiService, CustomerOrderIndexRequestRaw } from '../../services/orders-api.service';
import { CustomerOrder, CustomerOrderStatus } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import { StoreScrollService } from '../../../../core/services/store-scroll.service';

import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { SelectModule } from 'primeng/select';
import { FormsModule } from '@angular/forms';
import { getImageUrl } from '../../../../core/services/get-image-url';

@Component({
  selector: 'app-orders-page',
  standalone: true,
  imports: [
    CommonModule,
    ButtonModule,
    SkeletonModule,
    RouterModule,
    PaginatorModule,
    SelectModule,
    FormsModule,
  ],
  templateUrl: './orders-page.html',
  styleUrl: './orders-page.scss',
})
export class OrdersPage implements OnInit {
  private titleService = inject(Title);
  private router = inject(Router);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);
  private ordersApi = inject(OrdersApiService);
  private authService = inject(AuthService);
  protected brandThemeService = inject(BrandThemeService);
  private scrollService = inject(StoreScrollService);
  private cdr = inject(ChangeDetectorRef);
  private platformId = inject(PLATFORM_ID);

  orders: CustomerOrder[] = [];
  loading = true;
  loadingMore = false;
  initialLoadCompleted = false;

  currentPage = 1;
  lastPage = 1;
  totalItemsCount = 0;
  rows = 10;
  pageLinkSize = 5;

  @HostListener('window:resize')
  onResize() {
    this.updatePageLinkSize();
  }

  private updatePageLinkSize() {
    if (isPlatformBrowser(this.platformId)) {
      this.pageLinkSize = window.innerWidth < 640 ? 3 : 5;
    }
  }

  selectedStatus: CustomerOrderStatus | null = null;
  statusOptions = [
    { label: 'Pending Payment', value: CustomerOrderStatus.PENDING_PAYMENT },
    { label: 'Payment Resubmission', value: CustomerOrderStatus.PAYMENT_RESUBMISSION },
    { label: 'Pending', value: CustomerOrderStatus.PENDING },
    { label: 'Awaiting Stock', value: CustomerOrderStatus.AWAITING_STOCK },
    { label: 'In Transit', value: CustomerOrderStatus.IN_TRANSIT },
    { label: 'Delivered', value: CustomerOrderStatus.DELIVERED },
    { label: 'Completed', value: CustomerOrderStatus.COMPLETED },
    { label: 'Cancelled', value: CustomerOrderStatus.CANCELLED },
    { label: 'Returned', value: CustomerOrderStatus.RETURNED },
    { label: 'For Return', value: CustomerOrderStatus.FOR_RETURN },
  ];

  get totalCount(): number {
    return this.totalItemsCount || this.orders?.length || 0;
  }

  constructor() {
    effect(() => {
      if (this.authService.isLoggedIn()) {
        untracked(() => this.fetchOrders());
      } else if (this.authService.initialAppLoaded() && !this.authService.isLoggedIn()) {
        this.router.navigate(['/auth/login']);
      }
    });
  }

  ngOnInit() {
    this.updatePageLinkSize();
    this.titleService.setTitle(`Order History | ${this.brandThemeService.companyName()}`);
  }

  fetchOrders(page = 1) {
    if (page === 1) {
      this.loading = true;
    } else {
      this.loadingMore = true;
    }

    const params: CustomerOrderIndexRequestRaw = { page };
    if (this.selectedStatus) {
      params.status = this.selectedStatus;
    }

    this.ordersApi.getOrders(params).subscribe({
      next: response => {
        this.orders = response.data || [];

        this.currentPage = response.meta.currentPage;
        this.lastPage = response.meta.lastPage;
        this.totalItemsCount = response.meta.total;
        this.rows = response.meta.perPage || 10;

        this.loading = false;
        this.loadingMore = false;
        this.initialLoadCompleted = true;
        this.cdr.markForCheck();
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Fetch Error',
          detail: 'Failed to load your orders.',
        });
        this.loading = false;
        this.loadingMore = false;
        this.initialLoadCompleted = true;
        this.cdr.markForCheck();
      },
    });
  }

  onPageChange(event: PaginatorState) {
    const page = (event.page ?? 0) + 1; // PrimeNG is 0-indexed, API is 1-indexed
    this.fetchOrders(page);
    this.scrollService.scrollToTop('smooth');
  }

  private isOrderPaymentConfirmed(order: CustomerOrder): boolean {
    const raw = order as unknown as Record<string, unknown>;
    // Only trust explicit approval evidence — never infer from status alone.
    if (raw['isPaymentApproved'] ?? raw['is_payment_approved']) return true;
    const paymentApprovals = (raw['paymentApprovals'] ?? raw['payment_approvals']) as
      | unknown[]
      | undefined;
    return Array.isArray(paymentApprovals) && paymentApprovals.length > 0;
  }

  getStatusBucket(order: CustomerOrder): string {
    const status = order.status;
    if (!status) return 'Ongoing';

    const raw = order as unknown as Record<string, unknown>;
    const paymentApprovals = (raw['paymentApprovals'] ?? raw['payment_approvals']) as
      | { status?: string }[]
      | undefined;
    const hasRejectedApproval =
      Array.isArray(paymentApprovals) && paymentApprovals.some(pa => pa.status === 'rejected');

    if (
      hasRejectedApproval &&
      (status === CustomerOrderStatus.PENDING_PAYMENT || status === CustomerOrderStatus.CANCELLED)
    ) {
      return 'Payment Rejected';
    }

    switch (status) {
      case CustomerOrderStatus.PAYMENT_RESUBMISSION:
        return 'Payment Resubmission Required';
      case CustomerOrderStatus.PENDING_PAYMENT:
        return this.isOrderPaymentConfirmed(order) ? 'For Payment Approval' : 'Awaiting Payment';
      case CustomerOrderStatus.PENDING:
        return 'Pending';
      case CustomerOrderStatus.AWAITING_STOCK:
        return 'Awaiting Stock';
      case CustomerOrderStatus.PARTIALLY_READY_FOR_PICKUP:
        return 'Partially Ready (Pickup)';
      case CustomerOrderStatus.PARTIALLY_READY_FOR_DELIVERY:
        return 'Partially Ready (Delivery)';
      case CustomerOrderStatus.FOR_DELIVERY:
        return 'Ready for Delivery';
      case CustomerOrderStatus.IN_TRANSIT:
        return 'In Transit';
      case CustomerOrderStatus.PARTIALLY_COMPLETED:
        return 'Partially Completed';
      case CustomerOrderStatus.DELIVERED:
        return 'Delivered';
      case CustomerOrderStatus.COMPLETED:
        return 'Received';
      case CustomerOrderStatus.CANCELLED:
      case CustomerOrderStatus.FAILED_TRANSIT:
        return 'Cancelled';
      case CustomerOrderStatus.FOR_PICKUP:
        return 'For Pickup';
      case CustomerOrderStatus.RETURNED:
        return 'Refunded';
      case CustomerOrderStatus.FOR_RETURN:
        return 'Requested Refund';
      default:
        return 'Unknown';
    }
  }

  getStatusClass(label: string): string {
    const map: Record<string, string> = {
      Received: 'received',
      Delivered: 'received',
      'For Payment Approval': 'pending-approval',
      'Awaiting Payment': 'awaiting-payment',
      'Payment Resubmission Required': 'resubmission-required',
      'Payment Resubmission': 'resubmission-required',
      'Payment Rejected': 'payment-rejected',
      Pending: 'pending',
      'Awaiting Stock': 'awaiting-stock',
      'Partially Ready (Pickup)': 'partially-ready',
      'Partially Ready (Delivery)': 'partially-ready',
      'Ready for Delivery': 'ready-delivery',
      'In Transit': 'in-transit',
      'Partially Completed': 'partially-completed',
      Cancelled: 'cancelled',
      Refunded: 'refunded',
      'Request for Refund': 'request-refund',
      'For Pickup': 'ready-pickup',
    };
    return map[label] || 'ongoing';
  }

  getOrderDisplayName(order: CustomerOrder): string {
    const items = order.items || [];
    if (items.length === 0) return 'Order ' + order.trackingId;

    const firstItem = items[0];
    const productName = firstItem.variation?.product?.name || 'Unknown Product';

    if (items.length > 1) {
      return `${productName} and ${items.length - 1} more`;
    }
    return productName;
  }

  getOrderItemsDescription(order: CustomerOrder): string {
    const items = order.items || [];
    if (items.length === 0) return 'No items listed';

    return items
      .map(item => {
        const name = item.variation?.product?.name || 'Item';
        const qty = item.quantity || 1;
        const attrValues = item.variation?.attributeValues;
        const spec =
          Array.isArray(attrValues) && attrValues.length > 0
            ? ` (${attrValues.map(av => (typeof av === 'string' ? av : av?.value || '')).filter(Boolean).join(', ')})`
            : '';
        return `${qty}x ${name}${spec}`;
      })
      .join(' • ');
  }

  getCompletedDate(order: CustomerOrder): string | null {
    if (!order) return null;
    const history = order.statusHistory || [];
    const completedEntry = history.find(
      h => h.status === CustomerOrderStatus.COMPLETED || h.status === 'completed'
    );
    if (completedEntry?.createdAt) {
      return completedEntry.createdAt;
    }
    const raw = order as unknown as Record<string, unknown>;
    if (raw['completedAt'] || raw['completed_at']) {
      return (raw['completedAt'] || raw['completed_at']) as string;
    }
    return null;
  }

  getOrderImage(order: CustomerOrder): string {
    const items = order.items || [];
    if (items.length > 0) {
      const firstItem = items[0];
      // Try variation image first
      if (firstItem.variation?.image?.url) {
        return getImageUrl(firstItem.variation.image.url);
      }
      // Try product thumbnail second
      if (firstItem.variation?.product?.thumbnail?.url) {
        return getImageUrl(firstItem.variation.product.thumbnail.url);
      }
      // Fallback to first product image
      const image = firstItem.variation?.product?.images?.[0]?.url;
      if (image) return getImageUrl(image);
    }
    return getImageUrl(undefined);
  }

  onViewDetails(order: CustomerOrder): void {
    this.router.navigate(['/account/orders', order.id, 'details']);
  }

  onRequestReturn(order: CustomerOrder): void {
    this.router.navigate(['/account/orders', order.id, 'request-return']);
  }

  onOrderReceived(order: CustomerOrder): void {
    this.confirmationService.confirm({
      header: 'Confirm Order Received',
      message: `Confirm that you have received order ${order.trackingId}?`,
      icon: 'pi pi-check-circle',
      acceptLabel: 'Yes, Received',
      rejectLabel: 'Cancel',
      accept: () => {
        this.ordersApi.updateOrderStatus(order.id, CustomerOrderStatus.COMPLETED).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Order Confirmed',
              detail: `Order ${order.trackingId} marked as received.`,
              life: 4000,
            });
            this.fetchOrders();
            this.cdr.markForCheck();
          },
          error: err => {
            this.messageService.add({
              severity: 'error',
              summary: 'Update Failed',
              detail: err.error?.message || 'Could not confirm order receipt.',
            });
          },
        });
      },
    });
  }

  onStatusChange() {
    this.fetchOrders(1);
  }

  onFilter(): void {
    // Intentionally empty
  }
}
