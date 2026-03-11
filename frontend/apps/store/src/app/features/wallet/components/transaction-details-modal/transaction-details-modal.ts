import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { Transaction } from '../wallet-page/wallet-page';

export interface TransactionDetail extends Transaction {
  productName: string;
  orderId: string;
  modeOfPayment: string;
  paymentNetwork: 'mastercard' | 'visa' | 'jcb' | null;
  transactionId: string;
  orderTime: string;
}

@Component({
  selector: 'app-transaction-details-modal',
  imports: [CommonModule, ButtonModule, DialogModule],
  templateUrl: './transaction-details-modal.html',
  styleUrl: './transaction-details-modal.scss',
})
export class TransactionDetailsModal {
  @Input() visible = false;
  @Input() transaction: TransactionDetail | null = null;
  @Output() visibleChange = new EventEmitter<boolean>();

  get dialogTitle(): string {
    return `${this.transaction?.type ?? ''} Transaction Details`;
  }

  onClose(): void {
    this.visibleChange.emit(false);
  }
}
