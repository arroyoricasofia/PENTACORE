import { Component, model, inject } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { Router } from '@angular/router';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';

@Component({
  selector: 'app-order-failure-popup',
  standalone: true,
  imports: [CommonModule, DialogModule, ButtonModule],
  templateUrl: './order-failure-popup.html',
  styleUrl: './order-failure-popup.scss',
})
export class OrderFailurePopup {
  private location = inject(Location);
  private router = inject(Router);

  checkoutStatus = model<'verifying' | 'awaiting_payment' | 'success' | 'failure' | 'cancel' | null>(null);
  orderId = model<string | null>(null);

  get isVisible(): boolean {
    return this.checkoutStatus() === 'failure' || this.checkoutStatus() === 'cancel';
  }

  dismissFailureModal() {
    this.checkoutStatus.set(null);
    this.orderId.set(null);
    this.location.replaceState('/checkout');
  }

  goToCart() {
    // Strip ?status=failure from history then navigate to cart without
    // pushing a new entry so back from cart skips the failure screen.
    this.dismissFailureModal();
    void this.router.navigate(['/cart'], { replaceUrl: true });
  }
}
