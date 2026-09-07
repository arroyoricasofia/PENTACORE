import { Component, inject, OnInit, ChangeDetectorRef, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { SkeletonModule } from 'primeng/skeleton';
import { MessageService } from 'primeng/api';
import { WalletCashInPage } from '../wallet-cash-in-page/wallet-cash-in-page';
import { WalletApiService, WalletTransaction, WalletPendingTopUp } from '../../services/wallet-api';
import { WalletTransactionType, PaymentApprovalStatus } from '@pentacore/models';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';

export type TransactionStatus = 'Successful' | 'Failed' | 'Pending' | 'Requires Resubmission';
export type TransactionType = 'Top Up' | 'Withdrawal' | 'Payment' | 'Refund';

export interface Transaction {
  id: string;
  type: TransactionType;
  date: string;
  amount: number;
  status: TransactionStatus;
  approvalId?: string;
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
  private messageService = inject(MessageService);
  protected brandThemeService = inject(BrandThemeService);

  balance = 0;
  balanceAsOf = '';
  loading = true;
  transactions: Transaction[] = [];
  pendingTopUps: WalletPendingTopUp[] = [];
  showCashIn = false;

  get resubmissionTopUp(): WalletPendingTopUp | null {
    return this.pendingTopUps.find(p => p.status === PaymentApprovalStatus.FOR_RESUBMISSION) ?? null;
  }

  ngOnInit() {
    this.titleService.setTitle(`E-Wallet | ${this.brandThemeService.companyName()}`);
    if (isPlatformBrowser(this.platformId)) {
      this.loadWallet();
    }
  }

  loadWallet(): void {
    this.loading = true;
    this.walletApi.getWallet(1, 8).subscribe({
      next: res => {
        try {
          this.balance = res?.balance || 0;
          this.pendingTopUps = res?.pendingTopUps || [];
          this.balanceAsOf = new Date().toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          });

          const pending = (this.pendingTopUps || []).map(p => ({
            _dateVal: new Date(p.createdAt).getTime(),
            id: p.id,
            approvalId: p.id,
            type: 'Top Up' as TransactionType,
            date: new Date(p.createdAt).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            }),
            amount: Number(p.amount || 0),
            status: (p.status === PaymentApprovalStatus.FOR_RESUBMISSION
              ? 'Requires Resubmission'
              : p.status === PaymentApprovalStatus.REJECTED
              ? 'Failed'
              : 'Pending') as TransactionStatus,
          }));

          const completed = (res?.transactions?.data || []).map(tx => ({
            _dateVal: new Date(tx.createdAt).getTime(),
            ...this.mapTransaction(tx),
          }));

          this.transactions = [...pending, ...completed]
            .sort((a, b) => b._dateVal - a._dateVal)
            .map(t => {
              const { _dateVal, ...rest } = t;
              return rest;
            });

          this.loading = false;
          this.cdr.markForCheck();
        } catch (e) {
          console.error('[loadWallet] Data mapping error:', e, res);
          this.loading = false;
          this.messageService.add({
            severity: 'error',
            summary: 'Wallet Unavailable',
            detail: 'We could not display your wallet details right now.',
          });
          this.cdr.markForCheck();
        }
      },
      error: err => {
        console.error('[loadWallet] API request error:', err);
        this.loading = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Wallet Unavailable',
          detail: err.error?.message || 'Unable to load your wallet balance and transactions.',
        });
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

  openTransactionDetails(approvalId?: string): void {
    if (approvalId) {
      this.router.navigate(['/account/transactions', approvalId], {
        queryParams: { from: '/account/wallet' },
      });
    } else {
      this.router.navigate(['/account/transactions'], {
        queryParams: { from: '/account/wallet' },
      });
    }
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

  getStatusClass(status: TransactionStatus): string {
    switch (status) {
      case 'Requires Resubmission':
        return 'status-resubmission';
      case 'Pending':
        return 'status-pending';
      case 'Successful':
        return 'status-successful';
      case 'Failed':
        return 'status-failed';
      default:
        return '';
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

    const rawAmount = Number(tx.amount ?? tx.approvedAmount ?? tx.requestedAmount ?? 0);

    return {
      id: tx.id,
      type: typeMap[tx.type] || 'Payment',
      date: new Date(tx.createdAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      amount: isDebit ? -rawAmount : rawAmount,
      status: 'Successful',
    };
  }
}
