import { Component, inject, input, output, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { DialogModule } from 'primeng/dialog';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { ButtonModule } from 'primeng/button';
import { RouterModule } from '@angular/router';
import { MessageService } from 'primeng/api';
import { CustomerOrder } from '@pentacore/models';

@Component({
  selector: 'app-order-status-dialogue',
  standalone: true,
  imports: [CommonModule, DialogModule, ProgressSpinnerModule, ButtonModule, RouterModule],
  templateUrl: './order-status-dialogue.html',
  styleUrl: './order-status-dialogue.scss',
})
export class OrderStatusDialogue {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly messageService = inject(MessageService);

  visible = input.required<boolean>();
  status = input.required<
    'verifying' | 'awaiting_payment' | 'success' | 'failure' | 'cancel' | null
  >();
  orderId = input<string | null>(null);
  paymentCode = input<string | null>(null);
  isPaymentCode = input<boolean>(false);
  lastOrder = input<CustomerOrder | null>(null);

  resetCheckout = output<void>();
  dismiss = output<void>();

  onHide() {
    if (this.status() === 'success') {
      this.resetCheckout.emit();
    } else {
      this.dismiss.emit();
    }
  }

  copyPaymentCode() {
    const code = this.paymentCode();
    if (!code) return;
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
}
