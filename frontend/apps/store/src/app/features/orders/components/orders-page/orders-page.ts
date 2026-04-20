import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService, MessageService } from 'primeng/api';
import { OrdersApiService } from '../../services/orders-api.service';
import { CustomerOrder, CustomerOrderStatus } from '@pentacore/models';

@Component({
  selector: 'app-orders-page',
  standalone: true,
  imports: [CommonModule, ButtonModule, ToastModule, ConfirmDialogModule],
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
  private cdr = inject(ChangeDetectorRef);

  orders: CustomerOrder[] = [];
  loading = true;

  get totalCount(): number {
    return this.orders?.length ?? 0;
  }

  ngOnInit() {
    this.titleService.setTitle('Orders');
    this.fetchOrders();
  }

  fetchOrders() {
    this.loading = true;
    this.ordersApi.getOrders().subscribe({
      next: (orders) => {
        this.orders = orders;
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Fetch Error',
          detail: 'Failed to load your orders.',
        });
        this.loading = false;
        this.cdr.markForCheck();
      },
    });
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
