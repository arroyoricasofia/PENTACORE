import { Component, inject, OnInit, PLATFORM_ID, ChangeDetectorRef } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { SkeletonModule } from 'primeng/skeleton';
import { MessageService } from 'primeng/api';
import { Transaction, TransactionType } from '../wallet-page/wallet-page';
import {
  TransactionDetailsModal,
  TransactionDetail,
} from '../transaction-details-modal/transaction-details-modal';
import { WalletApiService, WalletTransaction } from '../../services/wallet-api';
import { WalletTransactionType } from '@pentacore/models';

@Component({
  selector: 'app-wallet-transactions-page',
  imports: [CommonModule, ButtonModule, SkeletonModule, TransactionDetailsModal],
  templateUrl: './wallet-transactions-page.html',
  styleUrl: './wallet-transactions-page.scss',
})
export class WalletTransactionsPage implements OnInit {
  private titleService = inject(Title);
  private walletApi = inject(WalletApiService);
  private router = inject(Router);
  private platformId = inject(PLATFORM_ID);
  private cdr = inject(ChangeDetectorRef);
  private messageService = inject(MessageService);

  showTxDetail = false;
  selectedTx: TransactionDetail | null = null;
  transactions: Transaction[] = [];
  loading = true;
  currentPage = 1;
  totalPages = 1;

  ngOnInit() {
    this.titleService.setTitle('Wallet Transactions');
    if (isPlatformBrowser(this.platformId)) {
      this.loadTransactions();
    }
  }

  loadTransactions(): void {
    this.loading = true;
    this.walletApi.getWallet(this.currentPage, 20).subscribe({
      next: (res) => {
        this.transactions = res.transactions.data.map((tx) => this.mapTransaction(tx));
        this.totalPages = res.transactions.meta.lastPage;
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.loading = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Transactions Unavailable',
          detail: err.error?.message || 'Unable to load your wallet transactions.',
        });
        this.cdr.markForCheck();
      },
    });
  }

  goBack(): void {
    this.router.navigate(['/account/wallet']);
  }

  onViewTransaction(tx: Transaction): void {
    this.selectedTx = {
      ...tx,
      productName: '',
      orderId: '',
      modeOfPayment: '',
      paymentNetwork: null,
      transactionId: tx.id,
      orderTime: tx.date,
    };
    this.showTxDetail = true;
    this.cdr.markForCheck();
  }

  getAmountLabel(amount: number): string {
    return amount < 0 ? `${amount.toFixed(2)}` : `+${amount.toFixed(2)}`;
  }

  getTransactionIcon(type: TransactionType): string {
    const map: Record<TransactionType, string> = {
      'Top Up': 'pi pi-arrow-down',
      Withdrawal: 'pi pi-arrow-up',
      Payment: 'pi pi-lock',
      Refund: 'pi pi-replay',
    };
    return map[type];
  }

  onNextPage(): void {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
      this.loadTransactions();
    }
  }

  onPrevPage(): void {
    if (this.currentPage > 1) {
      this.currentPage--;
      this.loadTransactions();
    }
  }

  private mapTransaction(tx: WalletTransaction): Transaction {
    const typeMap: Record<string, TransactionType> = {
      [WalletTransactionType.TOPUP]: 'Top Up',
      [WalletTransactionType.WITHDRAWAL]: 'Withdrawal',
      [WalletTransactionType.PAYMENT]: 'Payment',
      [WalletTransactionType.REFUND]: 'Refund',
    };

    const isDebit =
      tx.type === WalletTransactionType.WITHDRAWAL || tx.type === WalletTransactionType.PAYMENT;

    return {
      id: tx.id,
      type: typeMap[tx.type] || 'Payment',
      date: new Date(tx.createdAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      amount: isDebit ? -Number(tx.amount) : Number(tx.amount),
      status: 'Successful',
    };
  }
}
