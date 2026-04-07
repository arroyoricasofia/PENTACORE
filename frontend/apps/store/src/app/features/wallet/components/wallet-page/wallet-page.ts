import { Component, inject, OnInit, ChangeDetectorRef, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { SkeletonModule } from 'primeng/skeleton';
import { WalletCashInPage } from '../wallet-cash-in-page/wallet-cash-in-page';
import { WalletApiService, WalletTransaction } from '../../services/wallet-api';
import { WalletTransactionType } from '@pentacore/models';

export type TransactionStatus = 'Successful' | 'Failed' | 'Pending';
export type TransactionType = 'Top Up' | 'Withdrawal' | 'Payment' | 'Refund';

export interface Transaction {
  id: string;
  type: TransactionType;
  date: string;
  amount: number;
  status: TransactionStatus;
}

@Component({
  selector: 'app-wallet-page',
  imports: [CommonModule, ButtonModule, SkeletonModule, WalletCashInPage],
  templateUrl: './wallet-page.html',
  styleUrl: './wallet-page.scss',
})
export class WalletPage implements OnInit {
  private titleService = inject(Title);
  private walletApi = inject(WalletApiService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  private platformId = inject(PLATFORM_ID);

  balance = 0;
  balanceAsOf = '';
  loading = true;
  transactions: Transaction[] = [];
  showCashIn = false;

  ngOnInit() {
    this.titleService.setTitle('Wallet');
    if (isPlatformBrowser(this.platformId)) {
      this.loadWallet();
    }
  }

  loadWallet(): void {
    this.loading = true;
    this.walletApi.getWallet(1, 8).subscribe({
      next: (res) => {
        this.balance = res.balance;
        this.balanceAsOf = new Date().toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        });
        this.transactions = res.transactions.data.map((tx) => this.mapTransaction(tx));
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.loading = false;
        this.cdr.markForCheck();
      },
    });
  }

  onCashIn(): void {
    this.showCashIn = true;
  }

  onCashInCompleted(): void {
    this.loadWallet();
  }

  onViewAll(): void {
    this.router.navigate(['/account/wallet/transactions']);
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
