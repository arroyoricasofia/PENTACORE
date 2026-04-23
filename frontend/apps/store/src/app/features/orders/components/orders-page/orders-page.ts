import { Component, inject, OnInit, ChangeDetectorRef, effect, untracked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { SkeletonModule } from 'primeng/skeleton';
import { ConfirmationService, MessageService } from 'primeng/api';
import { OrdersApiService } from '../../services/orders-api.service';
import { CustomerOrder, CustomerOrderStatus } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';

@Component({
  selector: 'app-orders-page',
  standalone: true,
  imports: [CommonModule, ButtonModule, ToastModule, ConfirmDialogModule, SkeletonModule, RouterModule],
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
  hasMoreOrders = false;
  totalItemsCount = 0;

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

    this.ordersApi.getOrders({ page }).subscribe({
      next: (response) => {
        const newOrders = response.data || [];

        if (page === 1) {
          this.orders = newOrders;
        } else {
          this.orders = [...this.orders, ...newOrders];
        }

        this.currentPage = response.meta.currentPage;
        this.lastPage = response.meta.lastPage;
        this.totalItemsCount = response.meta.total;
        this.hasMoreOrders = this.currentPage < this.lastPage;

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

  onLoadMore() {
    if (this.hasMoreOrders && !this.loadingMore) {
      this.fetchOrders(this.currentPage + 1);
    }
  }

  getStatusBucket(
    status: CustomerOrderStatus | null
  ): string {
    if (!status) return 'Ongoing';

    switch (status) {
      case CustomerOrderStatus.PENDING_PAYMENT:
        return 'For Payment Approval';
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
      case CustomerOrderStatus.COMPLETED:
        return 'Received';
      case CustomerOrderStatus.CANCELLED:
      case CustomerOrderStatus.FAILED_TRANSIT:
        return 'Cancelled';
      case CustomerOrderStatus.FOR_PICKUP:
        return 'Ready for Pickup';
      case CustomerOrderStatus.RETURNED:
        return 'Refunded';
      case CustomerOrderStatus.FOR_RETURN:
        return 'Request for Refund';
      default:
        return 'Unknown';
    }
  }

  getStatusClass(label: string): string {
    const map: Record<string, string> = {
      'Received': 'received',
      'For Payment Approval': 'pending-payment',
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
      'Ready for Pickup': 'ready-pickup',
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
        return firstItem.variation.image.imageUrl;
      }
      // Try product thumbnail second
      if (firstItem.variation?.product?.thumbnail?.imageUrl) {
        return firstItem.variation.product.thumbnail.imageUrl;
      }
      // Fallback to first product image
      const image = firstItem.variation?.product?.images?.[0]?.imageUrl;
      if (image) return image;
    }
    return 'https://placehold.co/80x80?text=IMG';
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

  onFilter(): void {
    console.log('Filter clicked');
  }
}
