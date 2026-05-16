import { Component, inject, OnInit, ChangeDetectorRef, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser, Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { MessageService, ConfirmationService } from 'primeng/api';
import { OrdersApiService } from '../../services/orders-api.service';
import { CustomerOrder, CustomerOrderItem, CustomerOrderStatus } from '@pentacore/models';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { getImageUrl } from '../../../../core/services/get-image-url';

@Component({
  selector: 'app-orders-details-page',
  standalone: true,
  imports: [CommonModule, ButtonModule, ToastModule, ConfirmDialogModule],
  providers: [MessageService, ConfirmationService],
  templateUrl: './orders-details-page.html',
  styleUrl: './orders-details-page.scss',
})
export class OrdersDetailsPage implements OnInit {
  private titleService = inject(Title);
  private location = inject(Location);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private ordersApi = inject(OrdersApiService);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);
  private cdr = inject(ChangeDetectorRef);
  private platformId = inject(PLATFORM_ID);

  order: CustomerOrder | null = null;
  loading = true;
  regenerating = false;

  ngOnInit() {
    this.titleService.setTitle('Order Details');
    this.route.params.subscribe((params) => {
      const orderId = params['order_id'];
      if (orderId) {
        this.fetchOrderDetails(orderId);
      }
    });
  }

  fetchOrderDetails(id: string) {
    this.loading = true;
    this.ordersApi.getOrder(id).subscribe({
      next: (res: unknown) => {
        // Handle both direct payload and { data: ... } envelope
        const payload = res as { data?: CustomerOrder };
        this.order = payload?.data ?? (res as CustomerOrder);
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Fetch Error',
          detail: 'Failed to load order details.',
        });
        this.loading = false;
        this.cdr.markForCheck();
      },
    });
  }

  getTimeline(): { label: string; value: string }[] {
    if (!this.order?.statusHistory) return [];

    const history = this.order.statusHistory;
    const findStatus = (status: CustomerOrderStatus) =>
      history.find((h) => h.status === status);

    const timeline = [];

    const placed =
      findStatus(CustomerOrderStatus.PENDING) ||
      findStatus(CustomerOrderStatus.PENDING_PAYMENT) ||
      findStatus(CustomerOrderStatus.AWAITING_STOCK);
    if (placed) timeline.push({ label: 'Placed on', value: this.formatDate(placed.createdAt) });

    const shipped = findStatus(CustomerOrderStatus.FOR_DELIVERY);
    if (shipped) timeline.push({ label: 'Shipped on', value: this.formatDate(shipped.createdAt) });

    const delivered = findStatus(CustomerOrderStatus.DELIVERED);
    if (delivered) timeline.push({ label: 'Delivered on', value: this.formatDate(delivered.createdAt) });

    const completed = findStatus(CustomerOrderStatus.COMPLETED);
    if (completed) timeline.push({ label: 'Completed on', value: this.formatDate(completed.createdAt) });

    const returned = findStatus(CustomerOrderStatus.RETURNED);
    if (returned) timeline.push({ label: 'Returned on', value: this.formatDate(returned.createdAt) });

    return timeline;
  }

  formatDate(dateStr: string): string {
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

  onConfirmReceipt() {
    if (!this.order) return;

    this.confirmationService.confirm({
      header: 'Confirm Order Received',
      message: `Confirm that you have received order ${this.order.trackingId}?`,
      icon: 'pi pi-check-circle',
      accept: () => {
        this.ordersApi.updateOrderStatus(this.order!.id, CustomerOrderStatus.COMPLETED).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Order Confirmed',
              detail: 'Order marked as received.',
            });
            this.fetchOrderDetails(this.order!.id);
          },
          error: (err) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Update Failed',
              detail: err.error?.message || 'Could not confirm receipt.',
            });
          },
        });
      },
    });
  }

  onBuyAgain() {
    if (!this.order) return;

    this.confirmationService.confirm({
      header: 'Proceed to Checkout',
      message: `Continue to checkout again for order ${this.order.trackingId}?`,
      icon: 'pi pi-shopping-bag',
      acceptLabel: 'Proceed',
      rejectLabel: 'Stay Here',
      accept: () => {
        void this.router.navigate(['/checkout'], { queryParams: { fromOrder: this.order!.id } });
      },
    });
  }

  onRequestRefund() {
    if (!this.order) return;
    this.router.navigate(['/account/orders', this.order.id, 'request-return']);
  }

  onViewHistory() {
    if (!this.order) return;
    this.router.navigate(['/account/orders', this.order.id, 'transaction-history']);
  }

  navigateToPreviousPage() {
    this.location.back();
  }

  get showConfirmReceipt(): boolean {
    return this.order?.status === CustomerOrderStatus.DELIVERED;
  }

  get showBuyAgain(): boolean {
    return this.order?.status === CustomerOrderStatus.COMPLETED;
  }

  private static readonly REFUND_WINDOW_DAYS = 7;

  private get refundEligibleDate(): Date | null {
    if (!this.order?.statusHistory) return null;
    const allowedStatuses = [CustomerOrderStatus.DELIVERED, CustomerOrderStatus.COMPLETED];
    const entry = this.order.statusHistory
      .filter((h) => allowedStatuses.includes(h.status as CustomerOrderStatus))
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
      .at(0);
    return entry ? new Date(entry.createdAt) : null;
  }

  get showRefundReturn(): boolean {
    if (this.order?.status !== CustomerOrderStatus.COMPLETED) return false;
    const eligibleDate = this.refundEligibleDate;
    if (!eligibleDate) return false;
    const msPerDay = 1000 * 60 * 60 * 24;
    const elapsed = (Date.now() - eligibleDate.getTime()) / msPerDay;
    return elapsed <= OrdersDetailsPage.REFUND_WINDOW_DAYS;
  }

  get totalAmount(): number {
    if (!this.order?.items) return 0;
    return this.order.items.reduce((acc, item) => {
      const price = item.variation?.price || 0;
      return acc + (price * item.quantity);
    }, 0);
  }

  get isOrderPaymentConfirmed(): boolean {
    if (!this.order) return false;
    const raw = this.order as unknown as Record<string, unknown>;
    const isPaymentApproved = Boolean(raw['isPaymentApproved'] ?? raw['is_payment_approved']);
    const paymentApprovals = (raw['paymentApprovals'] ?? raw['payment_approvals']) as unknown[] | undefined;

    if (isPaymentApproved) return true;
    if (Array.isArray(paymentApprovals) && paymentApprovals.length > 0) return true;

    return (
      this.order.status !== CustomerOrderStatus.PENDING_PAYMENT &&
      this.order.status !== CustomerOrderStatus.PENDING
    );
  }

  get isPendingPayment(): boolean {
    return this.order?.status === CustomerOrderStatus.PENDING_PAYMENT && !this.isOrderPaymentConfirmed;
  }

  get isForPaymentApproval(): boolean {
    return this.order?.status === CustomerOrderStatus.PENDING_PAYMENT && this.isOrderPaymentConfirmed;
  }

  get showPayNow(): boolean {
    return this.isPendingPayment && !!this.order?.paymentUrl && !this.isPaymentCode;
  }

  get isPaymentCode(): boolean {
    return !!this.order?.paymentUrl?.startsWith('CODE:');
  }

  get paymentCode(): string | null {
    if (this.isPaymentCode) {
      return this.order!.paymentUrl!.substring(5);
    }
    return null;
  }

  get paymentChannelLabel(): string {
    if (!this.order) return 'Standard Payment';
    const type = this.order.paymentMethodType;
    const channel = this.order.channelCode;

    if (type === 'PENTACORE_WALLET') return 'PentaCore Wallet';

    const channelLabels: Record<string, string> = {
      'GCASH': 'GCash',
      'MAYA': 'Maya',
      'GRABPAY': 'GrabPay',
      'SHOPEEPAY': 'ShopeePay',
      '7ELEVEN': '7-Eleven',
      'CEBUANA': 'Cebuana',
      'LBC': 'LBC',
      'PALAWAN': 'Palawan',
      'MLHUILLIER': 'MLhuillier',
      'ECPAY': 'ECPay',
      'BPI': 'BPI',
      'BDO': 'BDO',
      'UNIONBANK': 'UnionBank',
      'RCBC': 'RCBC',
      'METROBANK': 'Metrobank',
    };

    const typeLabels: Record<string, string> = {
      'EWALLET': 'E-Wallet',
      'OVER_THE_COUNTER': 'Over-the-Counter',
      'DIRECT_DEBIT': 'Bank Transfer',
      'VIRTUAL_ACCOUNT': 'Bank Transfer',
      'CARD': 'Credit/Debit Card',
      'QR_CODE': 'QR Code',
    };

    const channelName = channel ? channelLabels[channel] || channel : null;
    const typeName = type ? typeLabels[type] || type : 'Payment';

    return channelName ? `${channelName} (${typeName})` : typeName;
  }

  copyCode(): void {
    if (!this.paymentCode) return;
    const code = this.paymentCode;
    if (isPlatformBrowser(this.platformId) && navigator.clipboard) {
      navigator.clipboard.writeText(code).then(() => {
        this.messageService.add({
          severity: 'success',
          summary: 'Copied!',
          detail: `Payment code ${code} copied to clipboard.`,
          life: 3000,
        });
      });
    } else {
      this.messageService.add({
        severity: 'info',
        summary: 'Payment Code',
        detail: `Your payment code is: ${code}`,
        life: 8000,
      });
    }
  }

  regenerateCode(): void {
    if (!this.order || this.regenerating) return;

    this.confirmationService.confirm({
      header: 'Regenerate Payment Code',
      message: 'Your previous code may have expired. Generate a new one? This will invalidate any existing code.',
      icon: 'pi pi-refresh',
      acceptLabel: 'Regenerate',
      rejectLabel: 'Cancel',
      accept: () => {
        this.regenerating = true;
        this.cdr.markForCheck();
        this.ordersApi.regeneratePaymentCode(this.order!.id).subscribe({
          next: (res: unknown) => {
            const payload = res as { data?: CustomerOrder };
            this.order = payload?.data ?? (res as CustomerOrder);
            this.regenerating = false;
            this.messageService.add({
              severity: 'success',
              summary: 'Code Regenerated',
              detail: 'A new payment code has been generated. Please use this new code.',
              life: 6000,
            });
            this.cdr.markForCheck();
          },
          error: (err: unknown) => {
            this.regenerating = false;
            const apiError = err as { error?: { message?: string } };
            this.messageService.add({
              severity: 'error',
              summary: 'Regeneration Failed',
              detail: apiError.error?.message || 'Could not regenerate the payment code. Please try again.',
            });
            this.cdr.markForCheck();
          },
        });
      },
    });
  }

  openPaymentUrl(): void {
    if (this.order?.paymentUrl && isPlatformBrowser(this.platformId)) {
      window.open(this.order.paymentUrl, '_blank', 'noopener,noreferrer');
    }
  }

  getItemImage(item: CustomerOrderItem): string {
    const path = item.variation?.image?.imageUrl || item.variation?.product?.thumbnail?.imageUrl || item.variation?.product?.images?.[0]?.imageUrl;
    return getImageUrl(path);
  }
}
