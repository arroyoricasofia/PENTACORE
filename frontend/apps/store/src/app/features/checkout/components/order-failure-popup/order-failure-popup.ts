import { Component, model, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { RouterModule } from '@angular/router';
import { Location } from '@angular/common';

@Component({
  selector: 'app-order-failure-popup',
  standalone: true,
  imports: [CommonModule, DialogModule, ButtonModule, RouterModule],
  templateUrl: './order-failure-popup.html',
  styleUrl: './order-failure-popup.scss',
})
export class OrderFailurePopup {
  private location = inject(Location);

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
}
