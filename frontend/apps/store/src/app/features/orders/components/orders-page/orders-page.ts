import { Component, inject, OnInit, ChangeDetectorRef, effect, untracked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { SkeletonModule } from 'primeng/skeleton';
import { ConfirmationService, MessageService } from 'primeng/api';
import { OrdersApiService, CustomerOrderIndexRequestRaw } from '../../services/orders-api.service';
import { CustomerOrder, CustomerOrderStatus } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';

import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { SelectModule } from 'primeng/select';
import { FormsModule } from '@angular/forms';
import { getImageUrl } from '../../../../core/services/get-image-url';

@Component({
  selector: 'app-orders-page',
  standalone: true,
  imports: [CommonModule, ButtonModule, ToastModule, ConfirmDialogModule, SkeletonModule, RouterModule, PaginatorModule, SelectModule, FormsModule],
  providers: [ConfirmationService, MessageService],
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
  private cdr = inject(ChangeDetectorRef);

  orders: CustomerOrder[] = [];
  loading = true;
  loadingMore = false;
  initialLoadCompleted = false;

  currentPage = 1;
  lastPage = 1;
  totalItemsCount = 0;
  rows = 10;

  selectedStatus: CustomerOrderStatus | null = null;
  statusOptions = [
    { label: 'Pending Payment', value: CustomerOrderStatus.PENDING_PAYMENT },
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
         // Redirect to login if auth check finishes and we are not logged in.
         // Although the guard should handle this, this is a safety measure.
         this.router.navigate(['/auth/login']);
      }
    });
  }

  ngOnInit() {
    this.titleService.setTitle('Orders');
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
      next: (response) => {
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
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  private isOrderPaymentConfirmed(order: CustomerOrder): boolean {
    const raw = order as unknown as Record<string, unknown>;
    const isPaymentApproved = Boolean(raw['isPaymentApproved'] ?? raw['is_payment_approved']);
    const paymentApprovals = (raw['paymentApprovals'] ?? raw['payment_approvals']) as unknown[] | undefined;

    if (isPaymentApproved) return true;
    if (Array.isArray(paymentApprovals) && paymentApprovals.length > 0) return true;

    return (
      order.status !== CustomerOrderStatus.PENDING_PAYMENT &&
      order.status !== CustomerOrderStatus.PENDING
    );
  }

  getStatusBucket(order: CustomerOrder): string {
    const status = order.status;
    if (!status) return 'Ongoing';

    switch (status) {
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
      'Received': 'received',
      'Delivered': 'received',
      'For Payment Approval': 'pending-payment',
      'Awaiting Payment': 'pending-payment',
      'Pending': 'pending',
      'Awaiting Stock': 'awaiting-stock',
      'Partially Ready (Pickup)': 'partially-ready',
      'Partially Ready (Delivery)': 'partially-ready',
      'Ready for Delivery': 'ready-delivery',
      'In Transit': 'in-transit',
      'Partially Completed': 'partially-completed',
      'Cancelled': 'cancelled',
      'Refunded': 'refunded',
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

  getOrderImage(order: CustomerOrder): string {
    const items = order.items || [];
    if (items.length > 0) {
      const firstItem = items[0];
      // Try variation image first
      if (firstItem.variation?.image?.imageUrl) {
        return getImageUrl(firstItem.variation.image.imageUrl);
      }
      // Try product thumbnail second
      if (firstItem.variation?.product?.thumbnail?.imageUrl) {
        return getImageUrl(firstItem.variation.product.thumbnail.imageUrl);
      }
      // Fallback to first product image
      const image = firstItem.variation?.product?.images?.[0]?.imageUrl;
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
          error: (err) => {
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
