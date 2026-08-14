import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { AccordionModule } from 'primeng/accordion';
import { OrdersApiService } from '../../services/orders-api.service';
import { ReturnsApiService } from '../../../returns/services/returns-api.service';
import { CustomerOrder, CustomerOrderStatus, RefundRequest } from '@pentacore/models';
import { CurrencyPipe } from '@angular/common';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';
import { getDefaultPrice } from '../../../../shared/utils/get-default-price';

@Component({
  selector: 'app-orders-transaction-history-page',
  standalone: true,
  imports: [CommonModule, ButtonModule, AccordionModule],
  providers: [CurrencyPipe],
  templateUrl: './orders-transaction-history-page.html',
  styleUrl: './orders-transaction-history-page.scss',
})
export class OrdersTransactionHistoryPage implements OnInit {
  private titleService = inject(Title);
  private location = inject(Location);
  private route = inject(ActivatedRoute);
  private ordersApi = inject(OrdersApiService);
  private returnsApi = inject(ReturnsApiService);
  private cdr = inject(ChangeDetectorRef);
  protected brandThemeService = inject(BrandThemeService);

  order: CustomerOrder | null = null;
  refundRequest: RefundRequest | null = null;
  loading = true;

  ngOnInit() {
    this.titleService.setTitle(`Order Transaction History | ${this.brandThemeService.companyName()}`);
    this.route.params.subscribe(params => {
      const orderId = params['order_id'];
      if (orderId) {
        this.fetchOrderDetails(orderId);
      }
    });
  }

  fetchOrderDetails(id: string) {
    this.loading = true;
    this.ordersApi.getOrder(id).subscribe({
      next: order => {
        this.order = order;
        this.loading = false;
        this.cdr.markForCheck();
        this.fetchRefundRequest();
      },
      error: () => {
        this.loading = false;
        this.cdr.markForCheck();
      },
    });
  }

  private fetchRefundRequest(): void {
    if (!this.order || (!this.isInRefundProcess && !this.isRefunded)) return;
    this.returnsApi.getReturns({ page: 1, orderId: this.order.id }).subscribe({
      next: res => {
        if (res.data?.length > 0) {
          this.refundRequest = res.data[0];
          this.cdr.markForCheck();
        }
      },
      error: (err) => { console.error('Failed to fetch refund request for this order: ', this.order?.id, err); },
    });
  }

  navigateToPreviousPage() {
    this.location.back();
  }

  formatDate(dateStr: string | undefined): string {
    if (!dateStr) return 'N/A';
    const date = new Date(dateStr);
    return date.toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  }

  formatTimelineDate(dateStr: string | undefined): string {
    if (!dateStr) return 'N/A';
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
      month: 'long',
      day: '2-digit',
      year: 'numeric',
    });
  }

  getTimeline() {
    if (!this.order) return [];

    const timeline = [];

    // Order Placed
    timeline.push({
      label: 'Order Placed',
      date: this.formatTimelineDate(this.order.createdAt),
    });

    // Payment Completed
    if (this.order.paymentApprovals?.length) {
      const payment = this.order.paymentApprovals.find(p => p.status === 'APPROVED');
      if (payment) {
        timeline.push({
          label: 'Payment Completed',
          date: this.formatTimelineDate(payment.createdAt),
        });
      }
    } else {
      // Fallback or mock if no approvals yet but status is beyond pending
      if (this.order.status !== CustomerOrderStatus.PENDING) {
        timeline.push({
          label: 'Payment Completed',
          date: this.formatTimelineDate(this.order.createdAt),
        });
      }
    }

    // Order Delivered
    const delivered = this.order.statusHistory?.find(
      h => h.status === CustomerOrderStatus.DELIVERED
    );
    if (delivered) {
      timeline.push({
        label: 'Order Delivered',
        date: this.formatTimelineDate(delivered.createdAt),
      });
    }

    // Mocking refund steps if status is RETURNED or if there are refund requests (not fully available in DTO yet)
    // Based on image: Partial Refund Request Submitted, Partial Refund Request Accepted, Item Returned, Item Refunded
    if (this.order.status === CustomerOrderStatus.RETURNED) {
      timeline.push({
        label: 'Partial Refund Request Submitted',
        date: this.formatTimelineDate(this.order.updatedAt),
      });
      timeline.push({
        label: 'Partial Refund Request Accepted',
        date: this.formatTimelineDate(this.order.updatedAt),
      });
      timeline.push({
        label: 'Item Returned',
        date: this.formatTimelineDate(this.order.updatedAt),
      });
      timeline.push({
        label: 'Item Refunded',
        date: this.formatTimelineDate(this.order.updatedAt),
      });
    }

    return timeline;
  }

  get totalRefunded(): number {
    // Check if the order has been refunded (completed return)
    if (
      this.order?.status === CustomerOrderStatus.RETURNED ||
      this.order?.status === CustomerOrderStatus.PARTIALLY_RETURNED
    ) {
      // Mocking for now
      return 9750;
    }
    return 0;
  }

  get totalAmountFallback(): number {
    if (!this.order?.items) return 0;
    return this.order.items.reduce((acc, item) => {
      const priceVal = item.unitPrice ?? getDefaultPrice(item.variation) ?? '0';
      const price = typeof priceVal === 'string' ? parseFloat(priceVal) : priceVal;
      return acc + price * item.quantity;
    }, 0);
  }

  calculatePrice(item: NonNullable<CustomerOrder['items']>[number]): number {
    const priceVal = item.unitPrice ?? getDefaultPrice(item.variation) ?? 0;
    return typeof priceVal === 'string' ? parseFloat(priceVal) : priceVal || 0;
  }

  calculateSubtotal(item: NonNullable<CustomerOrder['items']>[number]): number {
    const price = this.calculatePrice(item);
    const quantity = item.quantity || 0;
    return price * quantity;
  }

  get totalItemCount(): number {
    if (!this.order?.items) return 0;
    return this.order.items.reduce((acc, item) => acc + (item.quantity || 0), 0);
  }

  get isInRefundProcess(): boolean {
    return this.order?.status === CustomerOrderStatus.FOR_RETURN;
  }

  get isRefunded(): boolean {
    return (
      this.order?.status === CustomerOrderStatus.RETURNED ||
      this.order?.status === CustomerOrderStatus.PARTIALLY_RETURNED
    );
  }

  get hasRefundInfo(): boolean {
    return this.isInRefundProcess || this.isRefunded;
  }

  get refundType(): string {
    return this.hasRefundInfo ? 'Partial Refund' : 'N/A';
  }

  get refundStatus(): string {
    if (this.order?.status === CustomerOrderStatus.FOR_RETURN) return 'In Progress';
    if (
      this.order?.status === CustomerOrderStatus.RETURNED ||
      this.order?.status === CustomerOrderStatus.PARTIALLY_RETURNED
    )
      return 'Completed';
    return 'N/A';
  }

  get totalAmount(): number {
    // If the API provides a non-zero totalAmount, use it
    const apiTotal = this.order?.totalAmount ? parseFloat(String(this.order.totalAmount)) : 0;
    if (apiTotal > 0) return apiTotal;

    // Otherwise calculate it: subtotal + shipping
    return this.subtotalAmount + this.deliveryCharge;
  }

  get netAmount(): number {
    return this.totalAmount - this.totalRefunded;
  }

  get subtotalAmount(): number {
    if (!this.order?.items || !Array.isArray(this.order.items)) return 0;

    return this.order.items.reduce((acc, item) => {
      const priceVal = item.unitPrice ?? getDefaultPrice(item.variation) ?? '0';
      const price = typeof priceVal === 'string' ? parseFloat(priceVal) : priceVal || 0;
      return acc + price * (item.quantity || 0);
    }, 0);
  }

  get deliveryCharge(): number {
    return parseFloat(String(this.order?.shippingAmount || '0'));
  }

  get paymentChannelLabel(): string {
    if (!this.order) return 'Standard Payment';
    const type = this.order.paymentMethodType;
    const channel = this.order.channelCode;

    if (type === 'PENTACORE_WALLET') return `${this.brandThemeService.companyName()} Wallet`;

    const channelLabels: Record<string, string> = {
      GCASH: 'GCash',
      MAYA: 'Maya',
      GRABPAY: 'GrabPay',
      SHOPEEPAY: 'ShopeePay',
      '7ELEVEN': '7-Eleven',
      CEBUANA: 'Cebuana',
      LBC: 'LBC',
      PALAWAN: 'Palawan',
      MLHUILLIER: 'MLhuillier',
      ECPAY: 'ECPay',
      BPI: 'BPI',
      BDO: 'BDO',
      UNIONBANK: 'UnionBank',
      RCBC: 'RCBC',
      METROBANK: 'Metrobank',
    };

    const typeLabels: Record<string, string> = {
      EWALLET: 'E-Wallet',
      OVER_THE_COUNTER: 'Over-the-Counter',
      DIRECT_DEBIT: 'Bank Transfer',
      VIRTUAL_ACCOUNT: 'Bank Transfer',
      CARD: 'Credit/Debit Card',
      QR_CODE: 'QR Code',
    };

    const channelName = channel ? channelLabels[channel] || channel : null;
    const typeName = type ? typeLabels[type] || type : 'Payment';

    return channelName ? `${channelName} (${typeName})` : typeName;
  }

  get refundMethodLabel(): string {
    if (!this.refundRequest?.refundMethod) return 'N/A';
    const method = this.refundRequest.refundMethod;
    if (method === 'wallet') return `${this.brandThemeService.companyName()} Wallet`;
    if (method === 'xendit' || method === 'manual' || method === 'saved_payment_method') {
      const channel = this.order?.channelCode;
      const type = this.order?.paymentMethodType;
      if (channel) return `Original Payment Method (${channel})`;
      if (type && type !== 'MANUAL') return `Original Payment Method (${type.replace(/_/g, ' ')})`;
      return 'Original Payment Method';
    }
    return method;
  }
}
