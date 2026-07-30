import { Component, inject, OnDestroy, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { OrdersApiService } from '../../../orders/services/orders-api.service';
import { CartStore } from '../../../cart/store/cart.store';
import { AuthService } from '../../../../core/services/auth-service';
import { CustomerOrder } from '@pentacore/models';

/** Total attempts before we give up and redirect to failure. */
const MAX_ATTEMPTS = 10;
/** Delay between each poll (ms). */
const POLL_INTERVAL_MS = 2000;

@Component({
  selector: 'app-checkout-callback-page',
  imports: [],
  templateUrl: './checkout-callback-page.html',
  styleUrl: './checkout-callback-page.scss',
})
export class CheckoutCallbackPage implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private ordersApi = inject(OrdersApiService);
  private cartStore = inject(CartStore);
  private authService = inject(AuthService);
  private platformId = inject(PLATFORM_ID);
  private titleService = inject(Title);

  /** Human-readable status message shown on the spinner screen. Reactive. */
  readonly statusMessage = signal('Verifying your payment…');
  /** 0–100 progress percentage for the progress bar. */
  readonly progress = signal(0);
  /** True once we've given up and are heading to the failure page. */
  readonly isFailing = signal(false);

  private pollTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    this.titleService.setTitle('Verifying Payment…');

    if (!isPlatformBrowser(this.platformId)) return;

    const params = this.route.snapshot.queryParams;
    const status = params['status'] as string | undefined;
    const orderId = params['orderId'] as string | undefined;

    // Guard: redirect immediately if params are missing (e.g. direct navigation).
    if (!status || !orderId) {
      window.location.replace('/checkout');
      return;
    }

    if (status === 'success') {
      sessionStorage.removeItem('pentacore_checkout_prefs');
      window.location.replace(`/account/orders/${orderId}/details?paymentSuccess=true`);
    } else {
      // failure or cancel — auto-cancel the order then bounce back to checkout.
      this.isFailing.set(true);
      this.statusMessage.set(
        status === 'cancel' ? 'Cancelling your order…' : 'Processing failed payment…'
      );
      this.autoCancelAndRecover(orderId);
    }
  }

  ngOnDestroy(): void {
    if (this.pollTimer) {
      clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }
  }

  // ─── Polling ────────────────────────────────────────────────────────────────

  private pollForConfirmation(orderId: string, attempts: number): void {
    // Update the progress bar and message based on how many attempts have passed.
    this.updateStatus(attempts);

    this.ordersApi.getOrder(orderId).subscribe({
      next: res => {
        const order = this.extractOrder(res);

        if (order && this.isConfirmed(order)) {
          // ✅ Payment confirmed — clear cart then navigate to order details.
          this.statusMessage.set('Payment confirmed! Redirecting…');
          this.progress.set(100);
          if (this.authService.isLoggedIn()) {
            this.cartStore.loadItems();
          }
          sessionStorage.removeItem('pentacore_checkout_prefs');
          // replace() removes the callback page from history entirely.
          window.location.replace(`/account/orders/${orderId}/details?paymentSuccess=true`);
        } else if (order && this.isDeferred(order)) {
          // OTC / VA codes — shouldn't normally reach callback, but handle gracefully.
          window.location.replace(`/checkout?status=success&orderId=${orderId}`);
        } else if (attempts < MAX_ATTEMPTS - 1) {
          // ⏳ Webhook not yet landed — wait and retry.
          this.pollTimer = setTimeout(
            () => this.pollForConfirmation(orderId, attempts + 1),
            POLL_INTERVAL_MS
          );
        } else {
          // ❌ Timeout — Xendit never confirmed. Cancel & send to failure.
          this.handleTimeout(orderId);
        }
      },
      error: () => {
        if (attempts < MAX_ATTEMPTS - 1) {
          this.pollTimer = setTimeout(
            () => this.pollForConfirmation(orderId, attempts + 1),
            POLL_INTERVAL_MS
          );
        } else {
          this.handleTimeout(orderId);
        }
      },
    });
  }

  private handleTimeout(orderId: string): void {
    this.isFailing.set(true);
    this.statusMessage.set('Payment could not be confirmed. Redirecting…');
    this.progress.set(100);
    this.autoCancelAndRecover(orderId, true);
  }

  /** Updates the displayed message and progress bar based on current attempt. */
  private updateStatus(attempts: number): void {
    const pct = Math.round((attempts / MAX_ATTEMPTS) * 90); // cap at 90 until confirmed
    this.progress.set(pct);

    if (attempts === 0) {
      this.statusMessage.set('Verifying your payment…');
    } else if (attempts < 4) {
      this.statusMessage.set('Still verifying… please wait.');
    } else if (attempts < 7) {
      this.statusMessage.set('This is taking a moment longer than usual…');
    } else {
      this.statusMessage.set('Almost done — waiting for payment processor response…');
    }
  }

  // ─── Cancel helpers ─────────────────────────────────────────────────────────

  private autoCancelAndRecover(orderId: string, timedOut = false): void {
    this.ordersApi.cancelOrderRequest(orderId).subscribe({
      next: () => {
        const target = timedOut
          ? `/checkout?status=failure&orderId=${orderId}`
          : `/checkout?recovered=true`;
        window.location.replace(target);
      },
      error: () => {
        // Even if cancel fails, bounce the user back to checkout.
        const target = timedOut
          ? `/checkout?status=failure&orderId=${orderId}`
          : `/checkout?recovered=true`;
        window.location.replace(target);
      },
    });
  }

  // ─── Helpers ────────────────────────────────────────────────────────────────

  private extractOrder(res: unknown): CustomerOrder | null {
    if (!res || typeof res !== 'object') return null;
    const source = res as Record<string, unknown>;
    return (source['data'] as CustomerOrder | undefined) ?? (res as CustomerOrder);
  }

  private isConfirmed(order: CustomerOrder): boolean {
    const raw = order as unknown as Record<string, unknown>;
    // Only trust explicit approval evidence — never infer from status alone.
    // syncWithXendit on the backend creates a PaymentApproval when Xendit confirms,
    // so paymentApprovals.length > 0 is the reliable signal.
    if (raw['isPaymentApproved'] ?? raw['is_payment_approved']) return true;
    const approvals = (raw['paymentApprovals'] ?? raw['payment_approvals']) as
      | unknown[]
      | undefined;
    return Array.isArray(approvals) && approvals.length > 0;
  }

  private isDeferred(order: CustomerOrder): boolean {
    return (
      order.paymentMethodType === 'OVER_THE_COUNTER' ||
      order.paymentMethodType === 'VIRTUAL_ACCOUNT'
    );
  }
}
