import { Component, inject, OnInit, ChangeDetectorRef, effect, untracked, PLATFORM_ID, HostListener } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { SkeletonModule } from 'primeng/skeleton';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { SelectModule } from 'primeng/select';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import {
  PaymentApproval,
  PaymentApprovalStatus,
  PaymentApprovalType,
} from '@pentacore/models';
import { TransactionsApiService } from '../../services/transactions-api';
import { AuthService } from '../../../../core/services/auth-service';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import { StoreScrollService } from '../../../../core/services/store-scroll.service';

@Component({
  selector: 'app-transactions-page',
  standalone: true,
  imports: [
    CommonModule,
    ButtonModule,
    SkeletonModule,
    RouterModule,
    PaginatorModule,
    SelectModule,
    FormsModule,
  ],
  templateUrl: './transactions-page.html',
  styleUrl: './transactions-page.scss',
})
export class TransactionsPage implements OnInit {
  private titleService = inject(Title);
  private router = inject(Router);
  private messageService = inject(MessageService);
  private transactionsApi = inject(TransactionsApiService);
  private authService = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);
  protected brandTheme = inject(BrandThemeService);
  private scrollService = inject(StoreScrollService);
  private platformId = inject(PLATFORM_ID);

  transactions: PaymentApproval[] = [];
  loading = true;
  initialLoadCompleted = false;

  currentPage = 1;
  lastPage = 1;
  totalItemsCount = 0;
  rows = 10;
  pageLinkSize = 5;

  @HostListener('window:resize')
  onResize() {
    this.updatePageLinkSize();
  }

  private updatePageLinkSize() {
    if (isPlatformBrowser(this.platformId)) {
      this.pageLinkSize = window.innerWidth < 640 ? 3 : 5;
    }
  }

  selectedStatus: PaymentApprovalStatus | null = null;
  selectedTargetType: PaymentApprovalType | null = null;

  readonly PaymentApprovalStatus = PaymentApprovalStatus;
  readonly PaymentApprovalType = PaymentApprovalType;

  statusOptions = [
    { label: 'All Statuses', value: null },
    { label: 'Pending Review', value: PaymentApprovalStatus.PENDING },
    { label: 'For Resubmission', value: PaymentApprovalStatus.FOR_RESUBMISSION },
    { label: 'Approved', value: PaymentApprovalStatus.APPROVED },
    { label: 'Rejected', value: PaymentApprovalStatus.REJECTED },
    { label: 'Cancelled', value: PaymentApprovalStatus.CANCELLED },
  ];

  typeOptions = [
    { label: 'All Types', value: null },
    { label: 'Order Payments', value: PaymentApprovalType.CUSTOMER_ORDER_PAYMENT },
    { label: 'Wallet Top-ups', value: PaymentApprovalType.WALLET_CASH_IN },
  ];

  getReferenceDisplay(item: PaymentApproval): string {
    const order = (item as unknown as Record<string, unknown>)['customerOrder'] as
      | { trackingId?: string; trackingIdNumber?: number }
      | undefined;
    if (order?.trackingId) {
      return order.trackingId;
    }
    if (order?.trackingIdNumber) {
      return `ORD-${String(order.trackingIdNumber).padStart(6, '0')}`;
    }
    if (item.targetType === PaymentApprovalType.WALLET_CASH_IN) {
      return 'Wallet Top-Up';
    }
    return 'Payment';
  }

  get pendingCount(): number {
    return this.transactions.filter(
      t => t.status === PaymentApprovalStatus.PENDING || t.status === PaymentApprovalStatus.FOR_RESUBMISSION
    ).length;
  }

  get resubmissionCount(): number {
    return this.transactions.filter(t => t.status === PaymentApprovalStatus.FOR_RESUBMISSION).length;
  }

  constructor() {
    effect(() => {
      if (this.authService.isLoggedIn()) {
        untracked(() => this.fetchTransactions());
      } else if (this.authService.initialAppLoaded() && !this.authService.isLoggedIn()) {
        this.router.navigate(['/auth/login']);
      }
    });
  }

  ngOnInit() {
    this.updatePageLinkSize();
    this.titleService.setTitle(`Transactions | ${this.brandTheme.companyName()}`);
  }

  fetchTransactions(page = 1) {
    this.loading = true;
    const params: {
      page: number;
      pageSize: number;
      status?: string;
      targetType?: string;
    } = {
      page,
      pageSize: this.rows,
    };

    if (this.selectedStatus) {
      params.status = this.selectedStatus;
    }
    if (this.selectedTargetType) {
      params.targetType = this.selectedTargetType;
    }

    this.transactionsApi.getTransactions(params).subscribe({
      next: response => {
        this.transactions = response.data || [];
        this.currentPage = response.meta?.currentPage || page;
        this.lastPage = response.meta?.lastPage || 1;
        this.totalItemsCount = response.meta?.total || this.transactions.length;
        this.rows = response.meta?.perPage || 10;

        this.loading = false;
        this.initialLoadCompleted = true;
        this.cdr.markForCheck();
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Fetch Error',
          detail: 'Failed to load your transaction history.',
        });
        this.loading = false;
        this.initialLoadCompleted = true;
        this.cdr.markForCheck();
      },
    });
  }

  onPageChange(event: PaginatorState) {
    const page = (event.page ?? 0) + 1;
    this.fetchTransactions(page);
    this.scrollService.scrollToTop('smooth');
  }

  onFilterChange() {
    this.fetchTransactions(1);
  }

  clearFilters() {
    this.selectedStatus = null;
    this.selectedTargetType = null;
    this.fetchTransactions(1);
  }

  onViewDetails(item: PaymentApproval): void {
    this.router.navigate(['/account/transactions', item.id]);
  }

  formatTargetType(type: PaymentApprovalType | string): string {
    switch (type) {
      case PaymentApprovalType.CUSTOMER_ORDER_PAYMENT:
        return 'Order Payment';
      case PaymentApprovalType.QUOTATION_PAYMENT:
        return 'Quotation Payment';
      case PaymentApprovalType.WALLET_CASH_IN:
        return 'E-Wallet Cash-In / Top-Up';
      case PaymentApprovalType.REFUND:
        return 'Refund Request';
      default:
        return String(type || 'Payment Transaction').replace(/_/g, ' ');
    }
  }

  getTargetIcon(type: PaymentApprovalType | string): string {
    switch (type) {
      case PaymentApprovalType.CUSTOMER_ORDER_PAYMENT:
        return 'pi pi-shopping-bag';
      case PaymentApprovalType.QUOTATION_PAYMENT:
        return 'pi pi-file-edit';
      case PaymentApprovalType.WALLET_CASH_IN:
        return 'pi pi-wallet';
      case PaymentApprovalType.REFUND:
        return 'pi pi-replay';
      default:
        return 'pi pi-credit-card';
    }
  }

  getStatusBadgeLabel(status: PaymentApprovalStatus | string): string {
    switch (status) {
      case PaymentApprovalStatus.PENDING:
        return 'Pending Verification';
      case PaymentApprovalStatus.APPROVED:
        return 'Approved';
      case PaymentApprovalStatus.FOR_RESUBMISSION:
        return 'Requires Resubmission';
      case PaymentApprovalStatus.REJECTED:
        return 'Rejected';
      default:
        return String(status);
    }
  }

  getStatusBadgeClass(status: PaymentApprovalStatus | string): string {
    switch (status) {
      case PaymentApprovalStatus.PENDING:
        return 'badge-pending';
      case PaymentApprovalStatus.APPROVED:
        return 'badge-approved';
      case PaymentApprovalStatus.FOR_RESUBMISSION:
        return 'badge-resubmission';
      case PaymentApprovalStatus.REJECTED:
        return 'badge-rejected';
      default:
        return 'badge-default';
    }
  }

  formatChannelDestination(item: PaymentApproval): string {
    const channel = item.channel ? String(item.channel).replace(/_/g, ' ') : 'Direct Bank';
    const dest = item.destination ? String(item.destination) : '';
    return dest ? `${channel} (${dest})` : channel;
  }
}
