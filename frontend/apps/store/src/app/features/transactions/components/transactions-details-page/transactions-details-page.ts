import {
  Component,
  inject,
  OnInit,
  OnDestroy,
  ChangeDetectorRef,
  signal,
  computed,
} from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { SkeletonModule } from 'primeng/skeleton';
import { DialogModule } from 'primeng/dialog';
import { MessageService } from 'primeng/api';
import { ImageModule } from 'primeng/image';
import {
  PaymentApproval,
  PaymentApprovalHistory,
  PaymentApprovalStatus,
  PaymentApprovalType,
  PaymentChannel,
  PaymentDestination,
} from '@pentacore/models';
import { TransactionsApiService } from '../../services/transactions-api';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import { getImageUrl } from '../../../../core/services/get-image-url';

@Component({
  selector: 'app-transactions-details-page',
  standalone: true,
  imports: [CommonModule, ButtonModule, SkeletonModule, DialogModule, RouterModule, ImageModule],
  templateUrl: './transactions-details-page.html',
  styleUrl: './transactions-details-page.scss',
})
export class TransactionsDetailsPage implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private location = inject(Location);
  private titleService = inject(Title);
  private messageService = inject(MessageService);
  private transactionsApi = inject(TransactionsApiService);
  private cdr = inject(ChangeDetectorRef);
  protected brandTheme = inject(BrandThemeService);

  transactionId = '';
  transaction: PaymentApproval | null = null;
  loading = true;
  submittingProof = false;
  showProofSuccessModal = signal(false);

  selectedProofFile: File | null = null;
  proofPreviewUrl: string | null = null;

  selectedChannelOption = signal<'DIRECT_BANK' | 'OTHER_BANK' | 'CHEQUE' | null>(null);
  selectedPaymentDestination = signal<PaymentDestination | null>(null);

  readonly PaymentApprovalStatus = PaymentApprovalStatus;
  readonly PaymentApprovalType = PaymentApprovalType;
  readonly PaymentChannel = PaymentChannel;
  readonly PaymentDestination = PaymentDestination;

  transactionTotal = computed(() => Number(this.transaction?.amount || 0));
  isOtherBankInstapay = computed(() => this.transactionTotal() <= 50000);

  resolvedPaymentChannel = computed<PaymentChannel | null>(() => {
    const opt = this.selectedChannelOption();
    if (!opt) return null;
    if (opt === 'DIRECT_BANK') return PaymentChannel.DIRECT_BANK;
    if (opt === 'CHEQUE') return PaymentChannel.CHEQUE;
    if (opt === 'OTHER_BANK') {
      return this.isOtherBankInstapay() ? PaymentChannel.INSTAPAY : PaymentChannel.PESONET;
    }
    return null;
  });

  bankToBankLabel = computed(() => {
    const dest = this.selectedPaymentDestination();
    if (dest === PaymentDestination.BPI) return 'BPI Account';
    return 'BDO Account';
  });

  bankToBankLogoUrl = computed(() => {
    const dest = this.selectedPaymentDestination();
    if (dest === PaymentDestination.BPI) return '/assets/BPI.svg';
    return '/assets/BDO.svg';
  });

  destinationLogoUrl = computed(() => {
    const dest = this.selectedPaymentDestination();
    if (dest === PaymentDestination.BPI) return '/assets/BPI.svg';
    if (dest === PaymentDestination.BDO) return '/assets/BDO.svg';
    return null;
  });

  get latestHistory(): PaymentApprovalHistory | null {
    if (this.transaction?.histories && this.transaction.histories.length > 0) {
      return this.transaction.histories[0];
    }
    return this.transaction?.currentStatus ?? null;
  }

  get proofUrl(): string | null {
    if (this.transaction?.histories && this.transaction.histories.length > 0) {
      const entryWithProof = this.transaction.histories.find(h => !!h.proofUrl);
      if (entryWithProof?.proofUrl) {
        return getImageUrl(entryWithProof.proofUrl);
      }
    }
    const rawUrl = this.latestHistory?.proofUrl;
    return rawUrl ? getImageUrl(rawUrl) : null;
  }

  get decisionNote(): string | null {
    return this.latestHistory?.decisionNote ?? null;
  }

  get decidedAt(): string | null {
    return this.latestHistory?.decidedAt ?? null;
  }

  get canSubmitProof(): boolean {
    return (
      this.transaction?.status === PaymentApprovalStatus.FOR_RESUBMISSION ||
      (this.transaction?.status === PaymentApprovalStatus.PENDING && !this.proofUrl)
    );
  }

  ngOnInit() {
    this.route.params.subscribe(params => {
      this.transactionId = params['id'];
      if (this.transactionId) {
        this.fetchDetails();
      }
    });
  }

  ngOnDestroy(): void {
    if (this.proofPreviewUrl) {
      URL.revokeObjectURL(this.proofPreviewUrl);
    }
  }

  fetchDetails() {
    this.loading = true;
    this.transactionsApi.getTransaction(this.transactionId).subscribe({
      next: res => {
        this.transaction = res;
        this.titleService.setTitle(
          `Transaction #${this.transaction.id.slice(0, 8)} | ${this.brandTheme.companyName()}`
        );

        // Pre-select existing channel and destination if available, or default to Direct Bank / BDO
        const channel = this.transaction.channel;
        const destination = this.transaction.destination;

        if (channel) {
          if (
            channel === PaymentChannel.INSTAPAY ||
            channel === PaymentChannel.PESONET
          ) {
            this.selectedChannelOption.set('OTHER_BANK');
          } else if (channel === PaymentChannel.CHEQUE) {
            this.selectedChannelOption.set('CHEQUE');
          } else {
            this.selectedChannelOption.set('DIRECT_BANK');
          }
        } else {
          this.selectedChannelOption.set('DIRECT_BANK');
        }

        if (destination) {
          this.selectedPaymentDestination.set(destination);
        } else {
          this.selectedPaymentDestination.set(PaymentDestination.BDO);
        }

        this.loading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Load Failed',
          detail: 'Failed to load transaction details.',
        });
        this.loading = false;
        this.cdr.markForCheck();
      },
    });
  }

  onSelectProofFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Invalid File Type',
        detail: 'Please upload a JPG, PNG, or WebP image.',
      });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.messageService.add({
        severity: 'warn',
        summary: 'File Too Large',
        detail: 'Image must be 5MB or smaller.',
      });
      return;
    }

    this.selectedProofFile = file;
    this.proofPreviewUrl = URL.createObjectURL(file);
    this.cdr.markForCheck();
  }

  clearProofFile(): void {
    if (this.proofPreviewUrl) {
      URL.revokeObjectURL(this.proofPreviewUrl);
    }
    this.selectedProofFile = null;
    this.proofPreviewUrl = null;
    this.cdr.markForCheck();
  }

  clearProofForm(): void {
    this.clearProofFile();
  }

  submitPaymentProof(): void {
    if (
      !this.transaction ||
      !this.selectedProofFile ||
      !this.resolvedPaymentChannel() ||
      !this.selectedPaymentDestination()
    ) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Incomplete Submission',
        detail: 'Please complete all steps: select channel, destination bank, and attach a proof image.',
      });
      return;
    }

    this.submittingProof = true;
    this.transactionsApi
      .submitProof(
        this.transaction.targetType,
        this.transaction.targetId,
        this.selectedProofFile,
        this.resolvedPaymentChannel()!,
        this.selectedPaymentDestination()!,
        this.transaction.amount ? Number(this.transaction.amount) : undefined,
        this.transaction.id
      )
      .subscribe({
        next: () => {
          this.messageService.add({
            severity: 'success',
            summary: 'Proof Submitted',
            detail: 'Your payment proof has been submitted for review.',
            life: 5000,
          });
          this.clearProofForm();
          this.submittingProof = false;
          this.showProofSuccessModal.set(true);
          this.fetchDetails();
        },
        error: (err: { error?: { message?: string } }) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Submission Failed',
            detail: err.error?.message || 'Could not submit payment proof. Please try again.',
          });
          this.submittingProof = false;
          this.cdr.markForCheck();
        },
      });
  }

  backToList() {
    const from = this.route.snapshot.queryParams['from'];
    if (from) {
      this.router.navigateByUrl(from);
      return;
    }

    if (window.history.length > 1) {
      this.location.back();
      return;
    }

    if (this.transaction?.targetType === PaymentApprovalType.WALLET_CASH_IN) {
      this.router.navigate(['/account/wallet']);
    } else if (
      this.transaction?.targetType === PaymentApprovalType.CUSTOMER_ORDER_PAYMENT ||
      this.transaction?.targetType === PaymentApprovalType.QUOTATION_PAYMENT
    ) {
      this.router.navigate(['/account/orders', this.transaction.targetId, 'details']);
    } else {
      this.router.navigate(['/account/transactions']);
    }
  }

  goToTargetResource() {
    if (!this.transaction) return;
    switch (this.transaction.targetType) {
      case PaymentApprovalType.CUSTOMER_ORDER_PAYMENT:
        this.router.navigate(['/account/orders', this.transaction.targetId, 'details']);
        break;
      case PaymentApprovalType.QUOTATION_PAYMENT:
        this.router.navigate(['/account/orders', this.transaction.targetId, 'details']);
        break;
      case PaymentApprovalType.WALLET_CASH_IN:
        this.router.navigate(['/account/wallet']);
        break;
      default:
        this.router.navigate(['/account/transactions']);
    }
  }

  formatTargetType(type?: PaymentApprovalType | string): string {
    switch (type) {
      case PaymentApprovalType.CUSTOMER_ORDER_PAYMENT:
        return 'Customer Order Payment';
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

  getStatusBadgeLabel(status?: PaymentApprovalStatus | string): string {
    switch (status) {
      case PaymentApprovalStatus.PENDING:
        return 'Pending Review';
      case PaymentApprovalStatus.APPROVED:
        return 'Approved & Confirmed';
      case PaymentApprovalStatus.FOR_RESUBMISSION:
        return 'Requires Resubmission';
      case PaymentApprovalStatus.REJECTED:
        return 'Rejected';
      default:
        return String(status || 'Unknown');
    }
  }

  getStatusBadgeClass(status?: PaymentApprovalStatus | string): string {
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

  formatHistoryProofUrl(rawUrl?: string | null): string | null {
    return rawUrl ? getImageUrl(rawUrl) : null;
  }
}
