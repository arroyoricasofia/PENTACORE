import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { Transaction, TransactionType } from '../wallet-page/wallet-page';
import {
  TransactionDetailsModal,
  TransactionDetail,
} from '../transaction-details-modal/transaction-details-modal';

@Component({
  selector: 'app-wallet-transactions-page',
  imports: [CommonModule, ButtonModule, TransactionDetailsModal],
  templateUrl: './wallet-transactions-page.html',
  styleUrl: './wallet-transactions-page.scss',
})
export class WalletTransactionsPage implements OnInit {
  private titleService = inject(Title);
  showTxDetail = false;
  selectedTx: TransactionDetail | null = null;
  private router = inject(Router);
  transactions: Transaction[] = [
    { id: '1', type: 'Purchase', date: '19 Dec 22:00', amount: -700, status: 'Successful' },
    { id: '2', type: 'Purchase', date: '19 Dec 22:00', amount: -700, status: 'Successful' },
    { id: '3', type: 'Purchase', date: '19 Dec 22:00', amount: -700, status: 'Successful' },
    { id: '4', type: 'Purchase', date: '19 Dec 22:00', amount: -700, status: 'Successful' },
    { id: '5', type: 'Purchase', date: '19 Dec 22:00', amount: -700, status: 'Successful' },
  ];

  goBack(): void {
    this.router.navigate(['/account/wallet']);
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
    this.titleService.setTitle('Wallet Transactions');
  }
}
