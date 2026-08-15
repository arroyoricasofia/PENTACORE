import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { OrdersApiService } from '../../services/orders-api.service';
import { ReturnsApiService } from '../../../returns/services/returns-api.service';
import { CustomerOrder, CustomerOrderStatus, PaymentApproval, PaymentApprovalStatus, RefundRequest } from '@pentacore/models';
import { CurrencyPipe } from '@angular/common';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import { getDefaultPrice } from '../../../../shared/utils/get-default-price';

export interface TimelineEvent {
  id: string;
  status: string;
  title: string;
  description: string;
  date: string;
  timestamp: number;
  icon: string;
  variant: 'success' | 'info' | 'warning' | 'danger' | 'purple' | 'neutral';
  isLatest: boolean;
}

@Component({
  selector: 'app-orders-transaction-history-page',
  standalone: true,
  imports: [CommonModule, ButtonModule],
  providers: [CurrencyPipe],
  templateUrl: './orders-transaction-history-page.html',
  styleUrl: './orders-transaction-history-page.scss',
})
export class OrdersTransactionHistoryPage implements OnInit {
  private titleService = inject(Title);
  private location = inject(Location);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private ordersApi = inject(OrdersApiService);
  private returnsApi = inject(ReturnsApiService);
  private cdr = inject(ChangeDetectorRef);
  protected brandThemeService = inject(BrandThemeService);

  order: CustomerOrder | null = null;
  refundRequest: RefundRequest | null = null;
  loading = true;

  ngOnInit() {
    this.titleService.setTitle(`Order History | ${this.brandThemeService.companyName()}`);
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

  onViewOrderDetails() {
    if (this.order) {
      void this.router.navigate(['/account/orders', this.order.id, 'details']);
    }
  }

  get latestPaymentApprovalId(): string | null {
    if (!this.order) return null;
    const raw = this.order as unknown as Record<string, unknown>;
    const paymentApprovals = (raw['paymentApprovals'] ?? raw['payment_approvals']) as
      | { id?: string | number }[]
      | undefined;
    if (Array.isArray(paymentApprovals) && paymentApprovals.length > 0 && paymentApprovals[0]?.id) {
      return String(paymentApprovals[0].id);
    }
    return null;
  }

  get hasTransactionDetails(): boolean {
    return !!this.latestPaymentApprovalId;
  }

  onViewTransactionDetails(): void {
    const id = this.latestPaymentApprovalId;
    if (id) {
      void this.router.navigate(['/account/transactions', id]);
    }
  }

  formatDate(dateStr: string | undefined): string {
    if (!dateStr) return 'N/A';
    const date = new Date(dateStr);
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  private mapStatusToEvent(status: string, createdAt: string, isLatest: boolean): TimelineEvent {
    const s = (status || '').toLowerCase().trim();
    let title = 'Status Update';
    let description = `Order status updated to ${status}.`;
    let icon = 'pi-clock';
    let variant: TimelineEvent['variant'] = 'info';

    switch (s) {
      case 'pending':
      case 'pending payment':
      case 'pending_payment':
        title = 'Order Placed & Awaiting Payment';
        description = 'Your order was created and is awaiting payment settlement.';
        icon = 'pi-shopping-cart';
        variant = 'warning';
        break;
      case 'payment resubmission':
      case 'payment_resubmission':
        title = 'Payment Proof Resubmission Requested';
        description = 'Our finance team requested a clearer payment receipt.';
        icon = 'pi-exclamation-triangle';
        variant = 'warning';
        break;
      case 'awaiting stock':
      case 'awaiting_stock':
        title = 'Awaiting Stock Allocation';
        description = 'Items in this order are queued for inventory allocation or backorder.';
        icon = 'pi-box';
        variant = 'warning';
        break;
      case 'preparing':
      case 'processing':
        title = 'Order Preparing';
        description = 'Our warehouse staff is picking and packing your items.';
        icon = 'pi-box';
        variant = 'info';
        break;
      case 'for pickup':
      case 'for_pickup':
      case 'partially ready for pickup':
      case 'partially_ready_for_pickup':
        title = 'Ready for Store Pickup';
        description = 'Your items are prepared and ready for collection at the fulfillment warehouse.';
        icon = 'pi-building';
        variant = 'info';
        break;
      case 'for delivery':
      case 'for_delivery':
      case 'partially ready for delivery':
      case 'partially_ready_for_delivery':
        title = 'Ready for Delivery';
        description = 'Your package is packaged and scheduled for dispatch.';
        icon = 'pi-truck';
        variant = 'info';
        break;
      case 'in transit':
      case 'in_transit':
        title = 'Out for Delivery / In Transit';
        description = 'Your package is on the way to your destination.';
        icon = 'pi-truck';
        variant = 'info';
        break;
      case 'delivered':
        title = 'Order Delivered';
        description = 'Your package was successfully delivered to your shipping address.';
        icon = 'pi-check-circle';
        variant = 'success';
        break;
      case 'completed':
      case 'partially completed':
      case 'partially_completed':
        title = 'Order Completed';
        description = 'The order has been completed and finalized.';
        icon = 'pi-check-circle';
        variant = 'success';
        break;
      case 'cancel requested':
      case 'cancel_requested':
        title = 'Cancellation Requested';
        description = 'A request to cancel this order has been submitted for review.';
        icon = 'pi-exclamation-circle';
        variant = 'danger';
        break;
      case 'cancelled':
        title = 'Order Cancelled';
        description = 'This order was cancelled.';
        icon = 'pi-times-circle';
        variant = 'danger';
        break;
      case 'for return':
      case 'for_return':
        title = 'Return / Refund Requested';
        description = 'A return request is being reviewed by our customer service team.';
        icon = 'pi-replay';
        variant = 'purple';
        break;
      case 'returned':
      case 'partially returned':
      case 'partially_returned':
        title = 'Returned & Processed';
        description = 'Returned items have been received and processed.';
        icon = 'pi-check-circle';
        variant = 'purple';
        break;
      case 'failed transit':
      case 'failed_transit':
        title = 'Delivery Attempt Unsuccessful';
        description = 'The carrier was unable to complete the delivery.';
        icon = 'pi-exclamation-triangle';
        variant = 'danger';
        break;
    }

    return {
      id: `status_${status}_${createdAt}`,
      status,
      title,
      description,
      date: this.formatDate(createdAt),
      timestamp: new Date(createdAt).getTime(),
      icon,
      variant,
      isLatest,
    };
  }

  get displayStatus(): { label: string; key: string } {
    if (!this.order) return { label: 'Unknown', key: 'unknown' };

    const raw = this.order as unknown as Record<string, unknown>;
    const paymentApprovals = (raw['paymentApprovals'] ?? raw['payment_approvals']) as
      | PaymentApproval[]
      | undefined;
    const latestApproval =
      Array.isArray(paymentApprovals) && paymentApprovals.length > 0 ? paymentApprovals[0] : null;

    const status = (this.order.status || '').toLowerCase().trim();

    if (status === 'pending' || status === 'pending payment' || status === 'pending_payment') {
      if (latestApproval) {
        const approvalStatus = String(latestApproval.status).toLowerCase();
        if (approvalStatus === 'pending') {
          return { label: 'Payment Under Review', key: 'payment-under-review' };
        }
        if (approvalStatus === 'for_resubmission') {
          return { label: 'Payment Resubmission', key: 'payment-resubmission' };
        }
        if (approvalStatus === 'rejected') {
          return { label: 'Payment Rejected', key: 'payment-rejected' };
        }
        if (approvalStatus === 'approved') {
          return { label: 'Payment Approved', key: 'payment-approved' };
        }
      }
      return { label: 'Awaiting Payment', key: 'pending-payment' };
    }

    if (status === 'for return' || status === 'for_return') {
      return { label: 'Return In Progress', key: 'for-return' };
    }

    return {
      label: this.order.status || 'Processing',
      key: (this.order.status || 'processing').toLowerCase().replace(/[\s_]+/g, '-'),
    };
  }

  get timelineEvents(): TimelineEvent[] {
    if (!this.order) return [];

    const raw = this.order as unknown as Record<string, unknown>;
    const historyList = (raw['statusHistory'] ?? raw['status_history']) as
      | { status?: string; createdAt?: string; created_at?: string }[]
      | undefined;

    const events: TimelineEvent[] = [];
    const seenStatuses = new Set<string>();

    // 1. Initial Order Placed milestone
    if (this.order.createdAt) {
      events.push({
        id: 'order_created',
        status: 'ORDER_PLACED',
        title: 'Order Placed',
        description: `Order #${this.order.trackingId} was created and placed.`,
        date: this.formatDate(this.order.createdAt),
        timestamp: new Date(this.order.createdAt).getTime(),
        icon: 'pi-shopping-cart',
        variant: 'info',
        isLatest: false,
      });
      seenStatuses.add('order_placed');
    }

    // 2. Add payment approval milestones if recorded
    const paymentApprovals = (raw['paymentApprovals'] ?? raw['payment_approvals']) as
      | PaymentApproval[]
      | undefined;
    if (Array.isArray(paymentApprovals)) {
      for (const pa of paymentApprovals) {
        if (pa.createdAt) {
          const dateStr = pa.createdAt;
          const pKey = `payment_submitted_${pa.id}`;
          if (!seenStatuses.has(pKey)) {
            seenStatuses.add(pKey);
            events.push({
              id: `payment_submitted_${pa.id}`,
              status: 'PAYMENT_SUBMITTED',
              title: 'Proof of Payment Submitted',
              description: 'Proof of payment was uploaded and queued for finance verification.',
              date: this.formatDate(dateStr),
              timestamp: new Date(dateStr).getTime(),
              icon: 'pi-credit-card',
              variant: 'warning',
              isLatest: false,
            });
          }
        }

        if (Array.isArray(pa.histories) && pa.histories.length > 0) {
          for (const h of pa.histories) {
            const hStatus = String(h.status).toLowerCase();
            const hDateStr = h.decidedAt || h.createdAt;
            if (!hDateStr) continue;

            if (hStatus === 'approved') {
              const key = `payment_approved_${h.id}`;
              if (!seenStatuses.has(key)) {
                seenStatuses.add(key);
                events.push({
                  id: `payment_approved_${h.id}`,
                  status: 'PAYMENT_APPROVED',
                  title: 'Payment Confirmed & Verified',
                  description: h.decisionNote
                    ? `Payment verified: ${h.decisionNote}`
                    : 'Payment verification was approved by the finance team.',
                  date: this.formatDate(hDateStr),
                  timestamp: new Date(hDateStr).getTime(),
                  icon: 'pi-check-circle',
                  variant: 'success',
                  isLatest: false,
                });
              }
            } else if (hStatus === 'rejected') {
              const key = `payment_rejected_${h.id}`;
              if (!seenStatuses.has(key)) {
                seenStatuses.add(key);
                events.push({
                  id: `payment_rejected_${h.id}`,
                  status: 'PAYMENT_REJECTED',
                  title: 'Payment Verification Rejected',
                  description: h.decisionNote
                    ? `Rejection note: ${h.decisionNote}`
                    : 'Payment proof was rejected by the finance team.',
                  date: this.formatDate(hDateStr),
                  timestamp: new Date(hDateStr).getTime(),
                  icon: 'pi-times-circle',
                  variant: 'danger',
                  isLatest: false,
                });
              }
            } else if (hStatus === 'for_resubmission' || hStatus === 'for resubmission') {
              const key = `payment_resubmission_${h.id}`;
              if (!seenStatuses.has(key)) {
                seenStatuses.add(key);
                events.push({
                  id: `payment_resubmission_${h.id}`,
                  status: 'PAYMENT_RESUBMISSION',
                  title: 'Payment Resubmission Requested',
                  description: h.decisionNote
                    ? `Finance note: ${h.decisionNote}`
                    : 'Please upload a clearer proof of payment.',
                  date: this.formatDate(hDateStr),
                  timestamp: new Date(hDateStr).getTime(),
                  icon: 'pi-exclamation-triangle',
                  variant: 'warning',
                  isLatest: false,
                });
              }
            }
          }
        } else {
          const paStatus = String(pa.status).toLowerCase();
          if (
            pa.status === PaymentApprovalStatus.APPROVED ||
            paStatus === 'approved'
          ) {
            const dateStr = pa.updatedAt || pa.createdAt;
            const pKey = `payment_approved_${pa.id}`;
            if (!seenStatuses.has(pKey)) {
              seenStatuses.add(pKey);
              events.push({
                id: `payment_approved_${pa.id}`,
                status: 'PAYMENT_APPROVED',
                title: 'Payment Confirmed & Verified',
                description: 'Payment verification was approved by the finance team.',
                date: this.formatDate(dateStr),
                timestamp: new Date(dateStr).getTime(),
                icon: 'pi-check-circle',
                variant: 'success',
                isLatest: false,
              });
            }
          } else if (
            pa.status === PaymentApprovalStatus.REJECTED ||
            paStatus === 'rejected'
          ) {
            const dateStr = pa.updatedAt || pa.createdAt;
            const pKey = `payment_rejected_${pa.id}`;
            if (!seenStatuses.has(pKey)) {
              seenStatuses.add(pKey);
              events.push({
                id: `payment_rejected_${pa.id}`,
                status: 'PAYMENT_REJECTED',
                title: 'Payment Verification Rejected',
                description: 'Payment proof was rejected by the finance team.',
                date: this.formatDate(dateStr),
                timestamp: new Date(dateStr).getTime(),
                icon: 'pi-times-circle',
                variant: 'danger',
                isLatest: false,
              });
            }
          }
        }
      }
    }

    // 3. Add subsequent status transitions from statusHistory (excluding initial pending)
    if (Array.isArray(historyList) && historyList.length > 0) {
      for (const h of historyList) {
        const status = h.status;
        const dateStr = h.createdAt || h.created_at;
        if (!status || !dateStr) continue;

        const normalized = status.toLowerCase().trim();
        // Skip initial pending since 'Order Placed' already captures creation
        if (
          normalized === 'pending' ||
          normalized === 'pending payment' ||
          normalized === 'pending_payment'
        ) {
          continue;
        }

        const sKey = `${normalized}_${dateStr}`;
        if (!seenStatuses.has(sKey)) {
          seenStatuses.add(sKey);
          events.push(this.mapStatusToEvent(status, dateStr, false));
        }
      }
    }

    // Sort chronologically. For milestones that occurred in the same second / batch,
    // order by logical order lifecycle priority.
    events.sort((a, b) => {
      const timeDiff = a.timestamp - b.timestamp;
      // If events occurred within 5 seconds of each other (same operation batch/transaction),
      // order them according to lifecycle progression.
      if (Math.abs(timeDiff) <= 5000) {
        const pDiff = this.getEventPriority(a.status) - this.getEventPriority(b.status);
        if (pDiff !== 0) return pDiff;
      }
      return timeDiff;
    });

    // Mark the latest item
    if (events.length > 0) {
      events[events.length - 1].isLatest = true;
    }

    return events;
  }

  private getEventPriority(status: string): number {
    const s = (status || '').toLowerCase().trim();
    switch (s) {
      case 'order_placed':
        return 10;
      case 'payment_submitted':
        return 20;
      case 'payment_resubmission':
        return 25;
      case 'payment_rejected':
        return 28;
      case 'payment_approved':
        return 30;
      case 'awaiting stock':
      case 'awaiting_stock':
        return 40;
      case 'preparing':
      case 'processing':
        return 50;
      case 'for pickup':
      case 'for_pickup':
      case 'partially ready for pickup':
      case 'partially_ready_for_pickup':
      case 'for delivery':
      case 'for_delivery':
      case 'partially ready for delivery':
      case 'partially_ready_for_delivery':
        return 60;
      case 'in transit':
      case 'in_transit':
        return 70;
      case 'delivered':
        return 80;
      case 'completed':
      case 'partially completed':
      case 'partially_completed':
        return 90;
      case 'cancel requested':
      case 'cancel_requested':
      case 'cancelled':
        return 100;
      case 'for return':
      case 'for_return':
      case 'returned':
      case 'partially returned':
      case 'partially_returned':
        return 110;
      default:
        return 50;
    }
  }

  get isPickupOrder(): boolean {
    if (!this.order) return false;
    const raw = this.order as unknown as Record<string, unknown>;
    const method = String(
      this.order.shippingMethod ??
      raw['shipping_method'] ??
      raw['deliveryMethod'] ??
      raw['delivery_method'] ??
      raw['fulfillmentMethod'] ??
      raw['fulfillment_method'] ??
      ''
    ).toLowerCase().trim();
    return method === 'pickup' || method === 'store pickup' || method === 'warehouse pickup';
  }

  get fulfillmentMethodLabel(): string {
    return this.isPickupOrder ? 'Warehouse Pickup' : 'Company Delivery';
  }

  readonly totalRefunded = 0;

  calculatePrice(item: NonNullable<CustomerOrder['items']>[number]): number {
    const priceVal = item.unitPrice ?? getDefaultPrice(item.variation) ?? 0;
    return typeof priceVal === 'string' ? parseFloat(priceVal) : Number(priceVal) || 0;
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
      const price = typeof priceVal === 'string' ? parseFloat(priceVal) : Number(priceVal) || 0;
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
