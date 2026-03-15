import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import {
  TransactionDetail,
  TransactionDetailsModal,
} from '../transaction-details-modal/transaction-details-modal';
import { CashInMethod, WalletCashInPage } from '../wallet-cash-in-page/wallet-cash-in-page';

export type TransactionStatus = 'Successful' | 'Failed' | 'Pending';
export type TransactionType = 'Purchase' | 'Cash In' | 'Refund';

export interface Transaction {
  id: string;
  type: TransactionType;
  date: string;
  amount: number;
  status: TransactionStatus;
}
@Component({
  selector: 'app-wallet-page',
  imports: [CommonModule, ButtonModule, TransactionDetailsModal, WalletCashInPage],
  templateUrl: './wallet-page.html',
  styleUrl: './wallet-page.scss',
})
export class WalletPage implements OnInit {
  private titleService = inject(Title);
  balance = 10000.0;
  balanceAsOf = 'December 19, 2025';
  showTxDetail = false;
  selectedTx: TransactionDetail | null = null;
  private router = inject(Router);

  transactions: Transaction[] = [
    { id: '1', type: 'Purchase', date: '19 Dec 22:00', amount: -700, status: 'Successful' },
    { id: '2', type: 'Purchase', date: '19 Dec 22:00', amount: -700, status: 'Successful' },
    { id: '3', type: 'Purchase', date: '19 Dec 22:00', amount: -700, status: 'Successful' },
    { id: '4', type: 'Purchase', date: '19 Dec 22:00', amount: -700, status: 'Successful' },
    { id: '5', type: 'Purchase', date: '19 Dec 22:00', amount: -700, status: 'Successful' },
    { id: '6', type: 'Purchase', date: '19 Dec 22:00', amount: -700, status: 'Successful' },
    { id: '7', type: 'Purchase', date: '19 Dec 22:00', amount: -700, status: 'Successful' },
    { id: '8', type: 'Purchase', date: '19 Dec 22:00', amount: -700, status: 'Successful' },
  ];

  showCashIn = false;

  onCashIn(): void {
    this.showCashIn = true;
  }

  onCashInCompleted(event: { amount: number; method: CashInMethod }): void {
    this.balance += event.amount; // update balance live
  }

  onViewAll(): void {
    this.router.navigate(['/account/wallet/transactions']);
  }

  onViewTransaction(tx: Transaction): void {
    // Replace with real service call using tx.id
    this.selectedTx = {
      ...tx,
      productName: 'Edging',
      orderId: '10928462537441',
      modeOfPayment: 'Credit/Debit Card',
      paymentNetwork: 'mastercard',
      transactionId: '0019374392637445235334',
      orderTime: '19 Dec 2025 22:50:01',
    };
    this.showTxDetail = true;
  }

  getAmountLabel(amount: number): string {
    return amount < 0 ? `${amount.toFixed(2)}` : `+${amount.toFixed(2)}`;
  }

  getTransactionIcon(type: TransactionType): string {
    const map: Record<TransactionType, string> = {
      Purchase: 'pi pi-lock',
      'Cash In': 'pi pi-arrow-down',
      Refund: 'pi pi-arrow-up',
    };
    return map[type];
  }

  ngOnInit() {
    this.titleService.setTitle('Wallet');
  }
}
