import {
  Component,
  inject,
  OnInit,
  OnDestroy,
  ChangeDetectorRef,
  PLATFORM_ID,
  effect,
  untracked,
  signal,
  computed,
} from '@angular/core';
import { CommonModule, Location, isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { MessageService, ConfirmationService } from 'primeng/api';
import { OrdersApiService } from '../../services/orders-api.service';
import {
  Address,
  CustomerOrder,
  CustomerOrderItem,
  CustomerOrderStatus,
  PaymentApprovalStatus,
  PaymentChannel,
  PaymentDestination,
} from '@pentacore/models';
import { getImageUrl } from '../../../../core/services/get-image-url';
import { AuthService } from '../../../../core/services/auth-service';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import { getDefaultPrice } from '../../../../shared/utils/get-default-price';
import { ImageModule } from 'primeng/image';
import { FormatMeasurementPipe } from '../../../../shared/pipes/format-measurement.pipe';

@Component({
  selector: 'app-orders-details-page',
  standalone: true,
  imports: [CommonModule, ButtonModule, ImageModule, FormatMeasurementPipe],
  templateUrl: './orders-details-page.html',
  styleUrl: './orders-details-page.scss',
})
export class OrdersDetailsPage implements OnInit, OnDestroy {
  private titleService = inject(Title);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private location = inject(Location);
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

  selectedChannelOption = signal<'DIRECT_BANK' | 'OTHER_BANK' | 'CHEQUE' | null>(null);
  selectedPaymentDestination = signal<PaymentDestination | null>(null);

  readonly PaymentChannel = PaymentChannel;
  readonly PaymentDestination = PaymentDestination;

  orderTotal = computed(() => Number(this.order?.totalAmount || 0));
  isOtherBankInstapay = computed(() => this.orderTotal() <= 50000);

  formatAddress(addr: Address | Record<string, unknown> | string | null | undefined): string {
    if (!addr) return '';
    if (typeof addr === 'string') return addr;
    const raw = addr as unknown as Record<string, unknown>;
    const parts: string[] = [];
    const street = (raw['street'] as string | undefined)?.trim?.() || (raw['street'] as string | undefined);
    const rawLine = (raw['addressLine'] || raw['address_line']) as string | undefined;
    const addressLine = rawLine?.trim?.() || rawLine;
    const barangay = (raw['barangay'] as string | undefined)?.trim?.() || (raw['barangay'] as string | undefined);
    const rawCity = (raw['cityMunicipality'] || raw['city_municipality']) as string | undefined;
    const city = rawCity?.trim?.() || rawCity;
    const province = (raw['province'] as string | undefined)?.trim?.() || (raw['province'] as string | undefined);
    const postal = ((raw['postalCode'] || raw['postal_code']) as string | number | undefined)?.toString?.().trim?.() || (raw['postalCode'] as string | undefined);
    const country = (raw['country'] as { name?: string } | undefined)?.name || (raw['country_name'] as string | undefined) || 'Philippines';

    if (street) parts.push(street);
    if (addressLine && (!street || !addressLine.toLowerCase().includes(street.toLowerCase()))) {
      parts.push(addressLine);
    }
    if (barangay) parts.push(barangay.toLowerCase().startsWith('brgy') ? barangay : `Brgy. ${barangay}`);
    if (city) parts.push(city);
    if (province && (!city || !city.toLowerCase().includes(province.toLowerCase()))) {
      parts.push(province);
    }
    if (postal) parts.push(String(postal));
    if (country) parts.push(country);
    return parts.filter(Boolean).join(', ');
  }

  canCancelOrder = computed(() => {
    if (!this.order) return false;
    const status = this.order.status;

    // Hide cancel button if order is already cancelled or cancel requested
    if (
      status === CustomerOrderStatus.CANCELLED ||
      status === CustomerOrderStatus.CANCEL_REQUESTED
    ) {
      return false;
    }

    // Hide cancel button if payment is approved or order is finalized/delivered
    if (
      this.isOrderPaymentConfirmed ||
      this.order.isPaymentApproved ||
      status === CustomerOrderStatus.COMPLETED ||
      status === CustomerOrderStatus.DELIVERED ||
      status === CustomerOrderStatus.RETURNED ||
      status === CustomerOrderStatus.FOR_RETURN ||
      status === CustomerOrderStatus.PARTIALLY_RETURNED
    ) {
      return false;
    }

    return (
      status === CustomerOrderStatus.PENDING_PAYMENT ||
      status === CustomerOrderStatus.PAYMENT_RESUBMISSION ||
      status === CustomerOrderStatus.PENDING
    );
  });

  resolvedPaymentChannel = computed<PaymentChannel | null>(() => {
    const opt = this.selectedChannelOption();
    if (!opt) return null;
    if (opt === 'DIRECT_BANK') return PaymentChannel.DIRECT_BANK;
    if (opt === 'CHEQUE') return PaymentChannel.CHEQUE;
    if (opt === 'OTHER_BANK') {
      return this.isOtherBankInstapay() ? PaymentChannel.INSTAPAY : PaymentChannel.PESONET;
    }
    return null;
  });

  destinationLogoUrl = computed(() => {
    const dest = this.selectedPaymentDestination();
    if (dest === PaymentDestination.BPI) return '/assets/BPI.svg';
    if (dest === PaymentDestination.BDO) return '/assets/BDO.svg';
    return null;
  });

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
    this.titleService.setTitle(`Order Details | ${this.brandThemeService.companyName()}`);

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

        const brand = this.brandThemeService.companyName();
        const tracking = this.order?.trackingId || id.slice(0, 8);
        this.titleService.setTitle(`Order #${tracking} | ${brand}`);

        // Pre-select existing or default payment options on resubmission / initial load
        this.initializePaymentOptions();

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

  private initializePaymentOptions(): void {
    if (!this.order) return;

    const raw = this.order as unknown as Record<string, unknown>;
    const paymentApprovals = (raw['paymentApprovals'] ?? raw['payment_approvals']) as
      | { channel?: PaymentChannel; destination?: PaymentDestination }[]
      | undefined;
    const latestApproval =
      Array.isArray(paymentApprovals) && paymentApprovals.length > 0 ? paymentApprovals[0] : null;

    const channel = latestApproval?.channel;
    const destination = latestApproval?.destination;

    if (channel) {
      if (channel === PaymentChannel.INSTAPAY || channel === PaymentChannel.PESONET) {
        this.selectedChannelOption.set('OTHER_BANK');
      } else if (channel === PaymentChannel.CHEQUE) {
        this.selectedChannelOption.set('CHEQUE');
      } else {
        this.selectedChannelOption.set('DIRECT_BANK');
      }
    } else if (this.order.channelCode) {
      const code = this.order.channelCode.toUpperCase();
      if (code === 'BPI' || code === 'BDO') {
        this.selectedChannelOption.set('DIRECT_BANK');
      } else {
        this.selectedChannelOption.set('OTHER_BANK');
      }
    } else {
      this.selectedChannelOption.set('DIRECT_BANK');
    }

    if (destination) {
      this.selectedPaymentDestination.set(destination);
    } else if (this.order.channelCode) {
      const code = this.order.channelCode.toUpperCase();
      if (code === 'BDO') {
        this.selectedPaymentDestination.set(PaymentDestination.BDO);
      } else {
        this.selectedPaymentDestination.set(PaymentDestination.BPI);
      }
    } else {
      this.selectedPaymentDestination.set(PaymentDestination.BPI);
    }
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

    const resubmission = findStatus(CustomerOrderStatus.PAYMENT_RESUBMISSION);
    if (resubmission)
      timeline.push({
        label: 'Resubmission Requested on',
        value: this.formatDate(resubmission.createdAt),
      });

    const shipped = findStatus(CustomerOrderStatus.FOR_DELIVERY);
    if (shipped) timeline.push({ label: 'Shipped on', value: this.formatDate(shipped.createdAt) });

    const delivered = findStatus(CustomerOrderStatus.DELIVERED);
    if (delivered)
      timeline.push({ label: 'Delivered on', value: this.formatDate(delivered.createdAt) });

    const completed = findStatus(CustomerOrderStatus.COMPLETED);
    if (completed)
      timeline.push({ label: 'Completed on', value: this.formatDate(completed.createdAt) });

    const cancelled = findStatus(CustomerOrderStatus.CANCELLED);
    if (cancelled)
      timeline.push({ label: 'Cancelled on', value: this.formatDate(cancelled.createdAt) });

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
      acceptLabel: 'Yes, Received',
      rejectLabel: 'Not Yet',
      acceptButtonStyleClass: 'p-button-success',
      rejectButtonStyleClass: 'p-button-outlined p-button-secondary',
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

  onCancelOrder(): void {
    if (!this.order) return;

    this.confirmationService.confirm({
      header: 'Cancel Order',
      message: `Are you sure you want to cancel order ${this.order.trackingId}?`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, Cancel Order',
      rejectLabel: 'Keep Order',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => {
        this.ordersApi.cancelOrderRequest(this.order!.id).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Order Cancelled',
              detail: `Order ${this.order!.trackingId} has been cancelled successfully.`,
            });
            this.fetchOrderDetails(this.order!.id);
          },
          error: (err: { error?: { message?: string } }) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Cancellation Failed',
              detail: err.error?.message || 'Could not cancel order. Please try again.',
            });
          },
        });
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
    const from = this.route.snapshot.queryParams['from'];
    if (from) {
      void this.router.navigateByUrl(from);
      return;
    }

    if (window.history.length > 1) {
      this.location.back();
      return;
    }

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

  clearProofForm(): void {
    this.clearProofFile();
    this.selectedChannelOption.set(null);
    this.selectedPaymentDestination.set(null);
  }

  submitPaymentProof(): void {
    if (
      !this.order ||
      !this.selectedProofFile ||
      !this.resolvedPaymentChannel() ||
      !this.selectedPaymentDestination()
    ) {
      return;
    }

    this.submittingProof = true;
    this.ordersApi
      .submitPaymentProof(
        this.order.id,
        this.selectedProofFile,
        this.resolvedPaymentChannel()!,
        this.selectedPaymentDestination()!
      )
      .subscribe({
        next: () => {
          this.messageService.add({
            severity: 'success',
            summary: 'Proof Submitted',
            detail: 'Your payment proof has been submitted for review.',
            life: 5000,
          });
          this.clearProofForm();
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

  get latestPaymentApproval(): {
    status?: string;
    decisionNote?: string;
    channel?: PaymentChannel;
    destination?: PaymentDestination;
    histories?: { decisionNote?: string; status?: string; createdAt?: string }[];
  } | null {
    if (!this.order) return null;
    const raw = this.order as unknown as Record<string, unknown>;
    const paymentApprovals = (raw['paymentApprovals'] ?? raw['payment_approvals']) as
      | {
          status?: string;
          decisionNote?: string;
          channel?: PaymentChannel;
          destination?: PaymentDestination;
          histories?: { decisionNote?: string; status?: string; createdAt?: string }[];
        }[]
      | undefined;
    if (Array.isArray(paymentApprovals) && paymentApprovals.length > 0) {
      return paymentApprovals[0];
    }
    return null;
  }

  get isOrderPaymentConfirmed(): boolean {
    if (!this.order) return false;
    const raw = this.order as unknown as Record<string, unknown>;
    // Prefer explicit approval flags over status inference
    if (raw['isPaymentApproved'] ?? raw['is_payment_approved']) return true;
    const paymentApprovals = (raw['paymentApprovals'] ?? raw['payment_approvals']) as
      | { status?: string }[]
      | undefined;
    return Array.isArray(paymentApprovals) && paymentApprovals.some(pa => pa.status === 'approved');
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

  onViewTransactionDetails(): void {
    const id = this.latestPaymentApprovalId;
    if (id) {
      void this.router.navigate(['/account/transactions', id]);
    }
  }

  /** Order is waiting for customer to pay or resubmit proof — no approval evidence yet. */
  get isPendingPayment(): boolean {
    if (!this.order) return false;
    if (this.isOrderPaymentConfirmed) return false;

    // PAYMENT_RESUBMISSION orders or approvals always prompt for submission/resubmission
    if (this.isPaymentResubmission) {
      return true;
    }

    if (
      this.order.status === CustomerOrderStatus.PENDING_PAYMENT ||
      this.order.status === CustomerOrderStatus.PENDING ||
      this.order.status === CustomerOrderStatus.AWAITING_STOCK
    ) {
      // If a payment approval is already pending review, do not show the upload form
      const latest = this.latestPaymentApproval;
      return !(latest && (latest.status === PaymentApprovalStatus.PENDING || latest.status === 'pending'));
    }

    return false;
  }

  get isPaymentResubmission(): boolean {
    if (this.order?.status === CustomerOrderStatus.PAYMENT_RESUBMISSION) return true;
    const latest = this.latestPaymentApproval;
    return (
      latest?.status === PaymentApprovalStatus.FOR_RESUBMISSION ||
      latest?.status === 'for_resubmission' ||
      latest?.status === 'FOR_RESUBMISSION'
    );
  }

  get isPaymentRejected(): boolean {
    const raw = this.order as unknown as Record<string, unknown>;
    const paymentApprovals = (raw['paymentApprovals'] ?? raw['payment_approvals']) as
      | { status?: string }[]
      | undefined;
    return (
      (this.order?.status === CustomerOrderStatus.CANCELLED ||
        this.order?.status === CustomerOrderStatus.PENDING_PAYMENT) &&
      Array.isArray(paymentApprovals) &&
      paymentApprovals.some(pa => pa.status === 'rejected')
    );
  }

  get paymentRejectionNote(): string | null {
    const raw = this.order as unknown as Record<string, unknown>;
    const paymentApprovals = (raw['paymentApprovals'] ?? raw['payment_approvals']) as
      | {
          status?: string;
          decisionNote?: string;
          histories?: { decisionNote?: string; status?: string }[];
        }[]
      | undefined;
    if (!Array.isArray(paymentApprovals) || paymentApprovals.length === 0) return null;
    const rejected = paymentApprovals.find(pa => pa.status === 'rejected');
    return rejected?.histories?.[0]?.decisionNote ?? rejected?.decisionNote ?? null;
  }

  get resubmissionNote(): string | null {
    const raw = this.order as unknown as Record<string, unknown>;
    const paymentApprovals = (raw['paymentApprovals'] ?? raw['payment_approvals']) as
      | {
          status?: string;
          decisionNote?: string;
          histories?: { decisionNote?: string; status?: string }[];
        }[]
      | undefined;
    if (!Array.isArray(paymentApprovals) || paymentApprovals.length === 0) return null;
    const resubmission = paymentApprovals.find(
      pa => pa.status === 'FOR_RESUBMISSION' || pa.status === PaymentApprovalStatus.FOR_RESUBMISSION
    );
    if (resubmission) {
      return resubmission.histories?.[0]?.decisionNote ?? resubmission.decisionNote ?? null;
    }
    for (const pa of paymentApprovals) {
      const resubHistory = pa.histories?.find(
        h => h.status === 'FOR_RESUBMISSION' || h.status === PaymentApprovalStatus.FOR_RESUBMISSION
      );
      if (resubHistory?.decisionNote) return resubHistory.decisionNote;
    }
    return null;
  }

  /** Payment was submitted/resubmitted and staff needs to approve. */
  get isForPaymentApproval(): boolean {
    if (!this.order) return false;
    if (this.isOrderPaymentConfirmed) return false;
    if (this.isPaymentResubmission) return false;

    const latest = this.latestPaymentApproval;
    return latest?.status === PaymentApprovalStatus.PENDING || latest?.status === 'pending';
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
    if (
      this.order.status === CustomerOrderStatus.CANCELLED ||
      this.order.status === CustomerOrderStatus.CANCEL_REQUESTED ||
      this.order.status === CustomerOrderStatus.COMPLETED ||
      this.order.status === CustomerOrderStatus.RETURNED
    ) {
      return false;
    }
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

  getItemTotalPrice(item: CustomerOrderItem): number {
    if (item.totalAmount != null && !isNaN(Number(item.totalAmount))) {
      return Number(item.totalAmount);
    }
    if (item.subtotal != null && !isNaN(Number(item.subtotal))) {
      return Number(item.subtotal);
    }
    return this.getItemUnitPrice(item) * (Number(item.quantity) || 1);
  }

  getVariationLabel(item: CustomerOrderItem): string | null {
    if (item.variation?.name?.trim()) {
      return item.variation.name;
    }
    if (item.variation?.attributeValues && item.variation.attributeValues.length > 0) {
      return item.variation.attributeValues
        .map(av => (av.attribute?.name ? `${av.attribute.name}: ${av.value}` : av.value))
        .join(' · ');
    }
    return null;
  }

  get totalOrderedQuantity(): number {
    return this.order?.items?.reduce((s, i) => s + (Number(i.quantity) || 0), 0) ?? 0;
  }

  get totalReleasedQuantity(): number {
    return this.order?.items?.reduce((s, i) => s + (Number(i.releasedQuantity) || 0), 0) ?? 0;
  }

  get totalRemainingQuantity(): number {
    return Math.max(0, this.totalOrderedQuantity - this.totalReleasedQuantity);
  }

  get releasePercentage(): number {
    if (this.totalOrderedQuantity <= 0) return 0;
    return Math.min(100, Math.round((this.totalReleasedQuantity / this.totalOrderedQuantity) * 100));
  }

  get hasPartialRelease(): boolean {
    if (!this.order) return false;
    if (
      this.order.status === CustomerOrderStatus.CANCELLED ||
      this.order.status === CustomerOrderStatus.RETURNED
    ) {
      return false;
    }
    const released = this.totalReleasedQuantity;
    const ordered = this.totalOrderedQuantity;
    return released > 0 && released < ordered;
  }

  get isFullyReleased(): boolean {
    if (!this.order) return false;
    const ordered = this.totalOrderedQuantity;
    const released = this.totalReleasedQuantity;
    return ordered > 0 && released >= ordered;
  }

  getItemReleasedQty(item: CustomerOrderItem): number {
    return Number(item.releasedQuantity) || 0;
  }

  getItemRemainingQty(item: CustomerOrderItem): number {
    return Math.max(0, (Number(item.quantity) || 0) - this.getItemReleasedQty(item));
  }

  isItemPartiallyReleased(item: CustomerOrderItem): boolean {
    const released = this.getItemReleasedQty(item);
    const qty = Number(item.quantity) || 0;
    return released > 0 && released < qty;
  }

  isItemFullyReleased(item: CustomerOrderItem): boolean {
    const released = this.getItemReleasedQty(item);
    const qty = Number(item.quantity) || 0;
    return qty > 0 && released >= qty;
  }

  isItemUnreleased(item: CustomerOrderItem): boolean {
    return this.getItemReleasedQty(item) === 0;
  }
}
