import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService, MessageService } from 'primeng/api';

export type OrderStatus = 'Received' | 'Ongoing' | 'Cancelled' | 'Refunded';

export interface Order {
  id: string;
  productName: string;
  productImage: string;
  orderId: string;
  date: string;
  status: OrderStatus;
}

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

  orders: Order[] = [
    {
      id: '1',
      productName: 'Oak Marine Laminated Plywood',
      productImage: 'assets/images/plywood.jpg',
      orderId: 'ORD-2025-003',
      date: 'January 1, 2025',
      status: 'Received',
    },
    {
      id: '2',
      productName: 'White Marine Laminated Plywood',
      productImage: 'assets/images/plywood.jpg',
      orderId: 'ORD-2025-004',
      date: 'January 12, 2025',
      status: 'Ongoing',
    },
  ];

  get totalCount(): number {
    return this.orders.length;
  }

  onViewDetails(order: Order): void {
    this.router.navigate(['/account/orders', order.id, 'details']);
  }

  onRequestRefund(order: Order): void {
    this.confirmationService.confirm({
      header: 'Request Refund',
      message: `Are you sure you want to request a refund for order ${order.orderId}?`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, Request',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Refund Requested',
          detail: `Refund request for ${order.orderId} has been submitted.`,
          life: 4000,
        });
      },
    });
  }

  onBuyAgain(order: Order): void {
    this.messageService.add({
      severity: 'success',
      summary: 'Added to Cart',
      detail: `${order.productName} has been added to your cart.`,
      life: 4000,
    });
  }

  onRequestReturn(order: Order): void {
    this.router.navigate(['/account/orders', order.id, 'request-return']);
  }

  onOrderReceived(order: Order): void {
    this.confirmationService.confirm({
      header: 'Confirm Order Received',
      message: `Confirm that you have received order ${order.orderId}?`,
      icon: 'pi pi-check-circle',
      acceptLabel: 'Yes, Received',
      rejectLabel: 'Cancel',
      accept: () => {
        const found = this.orders.find(o => o.id === order.id);
        if (found) found.status = 'Received';
        this.messageService.add({
          severity: 'success',
          summary: 'Order Confirmed',
          detail: `Order ${order.orderId} marked as received.`,
          life: 4000,
        });
      },
    });
  }

  onFilter(): void {
    // Open filter modal — stub for now
    console.log('Filter clicked');
  }

  ngOnInit() {
    this.titleService.setTitle('Orders');
  }
}
