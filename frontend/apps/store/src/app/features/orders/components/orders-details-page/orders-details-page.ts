import {
  Component,
  inject,
  OnInit,
  OnDestroy,
  ChangeDetectorRef,
  PLATFORM_ID,
  effect,
  untracked,
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { MessageService, ConfirmationService } from 'primeng/api';
import { OrdersApiService } from '../../services/orders-api.service';
import { CustomerOrder, CustomerOrderItem, CustomerOrderStatus } from '@pentacore/models';
import { getImageUrl } from '../../../../core/services/get-image-url';
import { AuthService } from '../../../../core/services/auth-service';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import { getDefaultPrice } from '../../../../shared/utils/get-default-price';
import { ImageModule } from 'primeng/image';

@Component({
  selector: 'app-orders-details-page',
  standalone: true,
  imports: [CommonModule, ButtonModule, ImageModule],
  templateUrl: './orders-details-page.html',
  styleUrl: './orders-details-page.scss',
})
export class OrdersDetailsPage implements OnInit, OnDestroy {
  private titleService = inject(Title);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private ordersApi = inject(OrdersApiService);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);
  private cdr = inject(ChangeDetectorRef);
  private platformId = inject(PLATFORM_ID);
  private authService = inject(AuthService);
  protected brandThemeService = inject(BrandThemeService);

  order: CustomerOrder | null = null;
  loading = true;
  selectedProofFile: File | null = null;
  proofPreviewUrl: string | null = null;
  submittingProof = false;
  Number = Number;
  readonly getDefaultPrice = getDefaultPrice;

  get bankPaymentImageUrl(): string {
    const channel = (this.order?.channelCode || '').toUpperCase();
    if (channel === 'BDO') {
      return getImageUrl('uploads/payment_methods/bdo.jpg');
    }
    return getImageUrl('uploads/payment_methods/bpi.jpg');
  }

  get bankChannelName(): string {
    const channel = (this.order?.channelCode || '').toUpperCase();
    if (channel === 'BDO') return 'BDO (Banco de Oro)';
    return 'BPI (Bank of the Philippine Islands)';
  }

  /** Stored so we can remove it in ngOnDestroy. */
  private popstateGuard: (() => void) | null = null;

  constructor() {
    // Wait for auth to fully initialize (CSRF + /auth/status) before fetching.
    // This prevents a race where the component fires its API call before the
    // session cookie / CSRF token is ready, which causes a spurious 401 flash.
    effect(() => {
      if (this.authService.initialAppLoaded()) {
        untracked(() => {
          const orderId = this.route.snapshot.params['order_id'];
          if (orderId) this.fetchOrderDetails(orderId);
        });
      }
    });
  }

  ngOnInit() {
    this.titleService.setTitle('Order Details');

    // Detect a successful payment return from the /checkout/callback trampoline.
    if (isPlatformBrowser(this.platformId)) {
      const qp = this.route.snapshot.queryParams;
      if (qp['paymentSuccess'] === 'true') {
        // 1. Show success toast
        this.messageService.add({
          severity: 'success',
          summary: 'Payment Confirmed!',
          detail: 'Your order has been placed and payment was received.',
          life: 6000,
        });

        // 2. Clean the URL — remove ?paymentSuccess=true without re-navigating.
        //    Use window.history directly (NOT Angular's Location.replaceState) to
        //    avoid triggering Angular's router, which would cause route.params to
        //    re-emit and fire a second fetchOrderDetails call.
        window.history.replaceState(null, '', this.router.url.split('?')[0]);

        // 3. Clear checkout session preferences (the trampoline already did this
        //    but do it here too as a safety net)
        sessionStorage.removeItem('pentacore_checkout_prefs');

        // 4. Guard browser back so it can't return to the stale Xendit payment page.
        //    The in-page back button uses router.navigate instead, so this only
        //    catches the native browser back button.
        history.pushState({ pentacorePaymentGuard: true }, '', window.location.href);
        this.popstateGuard = () =>
          history.pushState({ pentacorePaymentGuard: true }, '', window.location.href);
        window.addEventListener('popstate', this.popstateGuard);
      }
    }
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
    const findStatus = (status: CustomerOrderStatus) => history.find(h => h.status === status);

    const timeline = [];

    const placed =
      findStatus(CustomerOrderStatus.PENDING) ||
      findStatus(CustomerOrderStatus.PENDING_PAYMENT) ||
      findStatus(CustomerOrderStatus.AWAITING_STOCK);
    if (placed) timeline.push({ label: 'Placed on', value: this.formatDate(placed.createdAt) });

    const shipped = findStatus(CustomerOrderStatus.FOR_DELIVERY);
    if (shipped) timeline.push({ label: 'Shipped on', value: this.formatDate(shipped.createdAt) });

    const delivered = findStatus(CustomerOrderStatus.DELIVERED);
    if (delivered)
      timeline.push({ label: 'Delivered on', value: this.formatDate(delivered.createdAt) });

    const completed = findStatus(CustomerOrderStatus.COMPLETED);
    if (completed)
      timeline.push({ label: 'Completed on', value: this.formatDate(completed.createdAt) });

    const returned = findStatus(CustomerOrderStatus.RETURNED);
    if (returned)
      timeline.push({ label: 'Returned on', value: this.formatDate(returned.createdAt) });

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
          error: err => {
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
    void this.router.navigate(['/account/orders']);
  }

  ngOnDestroy(): void {
    if (this.popstateGuard) {
      window.removeEventListener('popstate', this.popstateGuard);
    }
    if (this.proofPreviewUrl) {
      URL.revokeObjectURL(this.proofPreviewUrl);
    }
  }

  onSelectProofFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Invalid File Type',
        detail: 'Please upload a JPG, PNG, or WebP image.',
      });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.messageService.add({
        severity: 'warn',
        summary: 'File Too Large',
        detail: 'Image must be 5MB or smaller.',
      });
      return;
    }

    this.selectedProofFile = file;
    this.proofPreviewUrl = URL.createObjectURL(file);
    this.cdr.markForCheck();
  }

  clearProofFile(): void {
    if (this.proofPreviewUrl) {
      URL.revokeObjectURL(this.proofPreviewUrl);
    }
    this.selectedProofFile = null;
    this.proofPreviewUrl = null;
    this.cdr.markForCheck();
  }

  submitPaymentProof(): void {
    if (!this.order || !this.selectedProofFile) return;

    this.submittingProof = true;
    this.ordersApi.submitPaymentProof(this.order.id, this.selectedProofFile).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Proof Submitted',
          detail: 'Your payment proof has been submitted for review.',
          life: 5000,
        });
        this.clearProofFile();
        this.submittingProof = false;
        this.fetchOrderDetails(this.order!.id);
      },
      error: (err: { error?: { message?: string } }) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Submission Failed',
          detail: err.error?.message || 'Could not submit payment proof. Please try again.',
        });
        this.submittingProof = false;
        this.cdr.markForCheck();
      },
    });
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
      .filter(h => allowedStatuses.includes(h.status as CustomerOrderStatus))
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
    if (!this.order) return 0;
    // Prefer the stored totalAmount on the order (already includes discount)
    const orderTotal = (this.order as unknown as Record<string, unknown>)['totalAmount'];
    if (orderTotal !== undefined && orderTotal !== null) {
      return Number(orderTotal);
    }
    // Fallback: sum unit prices from items (saved at order-creation time)
    if (!this.order.items) return 0;
    return this.order.items.reduce((acc, item) => {
      const unitPrice = (item as unknown as Record<string, unknown>)['unitPrice'];
      const price = unitPrice !== undefined ? Number(unitPrice) : getDefaultPrice(item.variation);
      return acc + price * (item.quantity || 0);
    }, 0);
  }

  get isOrderPaymentConfirmed(): boolean {
    if (!this.order) return false;
    const raw = this.order as unknown as Record<string, unknown>;
    // Prefer explicit approval flags over status inference
    if (raw['isPaymentApproved'] ?? raw['is_payment_approved']) return true;
    const paymentApprovals = (raw['paymentApprovals'] ?? raw['payment_approvals']) as
      | unknown[]
      | undefined;
    return Array.isArray(paymentApprovals) && paymentApprovals.length > 0;

  }

  /** Order is waiting for customer to pay — no approval evidence yet. */
  get isPendingPayment(): boolean {
    return (
      this.order?.status === CustomerOrderStatus.PENDING_PAYMENT && !this.isOrderPaymentConfirmed
    );
  }

  /** Payment was submitted (e.g. proof uploaded / Xendit webhook) and staff needs to approve. */
  get isForPaymentApproval(): boolean {
    return (
      this.order?.status === CustomerOrderStatus.PENDING_PAYMENT && this.isOrderPaymentConfirmed
    );
  }

  get isAwaitingStock(): boolean {
    return this.order?.status === CustomerOrderStatus.AWAITING_STOCK;
  }

  get isPartiallyReadyForPickup(): boolean {
    return this.order?.status === CustomerOrderStatus.PARTIALLY_READY_FOR_PICKUP;
  }

  get isPartiallyReadyForDelivery(): boolean {
    return this.order?.status === CustomerOrderStatus.PARTIALLY_READY_FOR_DELIVERY;
  }

  get isForPickup(): boolean {
    return this.order?.status === CustomerOrderStatus.FOR_PICKUP;
  }

  get isForDelivery(): boolean {
    return this.order?.status === CustomerOrderStatus.FOR_DELIVERY;
  }

  get isInTransit(): boolean {
    return this.order?.status === CustomerOrderStatus.IN_TRANSIT;
  }

  get isFailedTransit(): boolean {
    return this.order?.status === CustomerOrderStatus.FAILED_TRANSIT;
  }

  get isDelivered(): boolean {
    return this.order?.status === CustomerOrderStatus.DELIVERED;
  }

  get isCompleted(): boolean {
    return this.order?.status === CustomerOrderStatus.COMPLETED;
  }

  get isPartiallyCompleted(): boolean {
    return this.order?.status === CustomerOrderStatus.PARTIALLY_COMPLETED;
  }

  get isCancelRequested(): boolean {
    return this.order?.status === CustomerOrderStatus.CANCEL_REQUESTED;
  }

  get isCancelled(): boolean {
    return this.order?.status === CustomerOrderStatus.CANCELLED;
  }

  get isForReturn(): boolean {
    return this.order?.status === CustomerOrderStatus.FOR_RETURN;
  }

  get isReturned(): boolean {
    return this.order?.status === CustomerOrderStatus.RETURNED;
  }

  get isPartiallyReturned(): boolean {
    return this.order?.status === CustomerOrderStatus.PARTIALLY_RETURNED;
  }

  /** Customer can request cancellation/refund for paid orders that are not yet received. */
  get showPreReceiptCancel(): boolean {
    if (!this.order) return false;
    const isPaid = this.isOrderPaymentConfirmed;
    const preReceiptStatuses = new Set([
      CustomerOrderStatus.PENDING,
      CustomerOrderStatus.AWAITING_STOCK,
      CustomerOrderStatus.FOR_PICKUP,
      CustomerOrderStatus.FOR_DELIVERY,
      CustomerOrderStatus.PARTIALLY_READY_FOR_PICKUP,
      CustomerOrderStatus.PARTIALLY_READY_FOR_DELIVERY,
      CustomerOrderStatus.IN_TRANSIT,
      CustomerOrderStatus.FAILED_TRANSIT,
      CustomerOrderStatus.PARTIALLY_COMPLETED,
    ]);
    return isPaid && preReceiptStatuses.has(this.order.status as CustomerOrderStatus);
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



  openPaymentUrl(): void {
    if (this.order?.paymentUrl && isPlatformBrowser(this.platformId)) {
      window.open(this.order.paymentUrl, '_blank', 'noopener,noreferrer');
    }
  }

  getItemImage(item: CustomerOrderItem): string {
    const path =
      item.variation?.image?.url ||
      item.variation?.product?.thumbnail?.url ||
      item.variation?.product?.images?.[0]?.url;
    return getImageUrl(path);
  }

  getItemUnitPrice(item: CustomerOrderItem): number {
    if (item.unitPrice != null && !isNaN(Number(item.unitPrice))) {
      return Number(item.unitPrice);
    }
    const varObj = item.variation as Record<string, unknown> | null;
    return Number(item.variation?.srp) || Number(varObj?.['price']) || 0;
  }
}
