import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { TagModule } from 'primeng/tag';
import { DialogModule } from 'primeng/dialog';
import { ImageModule } from 'primeng/image';
import { InputNumberModule } from 'primeng/inputnumber';
import { Title } from '@angular/platform-browser';
import {
  PaymentApproval,
  PaymentApprovalStatus,
  PaymentApprovalType,
  PermissionAction,
} from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { finalize } from 'rxjs';
import { PaymentApprovalsApiService } from '../../services/payment-approvals.api';
import { environment } from '../../../../../environments/environment';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-payment-approval-details-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    ButtonModule,
    MessageModule,
    TagModule,
    DialogModule,
    ImageModule,
    InputNumberModule,
    ConfirmDialogModule,
  ],
  providers: [],
  templateUrl: './payment-approval-details-page.html',
  styleUrl: './payment-approval-details-page.scss',
})
export class PaymentApprovalDetailsPage implements OnInit {
  private readonly title = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(PaymentApprovalsApiService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly cdr = inject(ChangeDetectorRef);
  protected readonly authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;
  readonly PaymentApprovalStatus = PaymentApprovalStatus;
  readonly PaymentApprovalType = PaymentApprovalType;

  get isCustomerOrder(): boolean {
    return (
      this.approval?.targetType === PaymentApprovalType.CUSTOMER_ORDER_PAYMENT ||
      this.approval?.targetType === PaymentApprovalType.QUOTATION_PAYMENT
    );
  }

  get orderDisplayTrackingId(): string | null {
    if (this.approval?.customerOrder?.trackingId) {
      return this.approval.customerOrder.trackingId;
    }
    if (this.approval?.customerOrder?.trackingIdNumber) {
      return `ORD-${String(this.approval.customerOrder.trackingIdNumber).padStart(6, '0')}`;
    }
    return null;
  }

  get targetDisplayLabel(): string {
    if (!this.approval) return '-';

    switch (this.approval.targetType) {
      case PaymentApprovalType.CUSTOMER_ORDER_PAYMENT: {
        const tracking = this.orderDisplayTrackingId;
        return tracking ? `Customer Order (${tracking})` : 'Customer Order';
      }

      case PaymentApprovalType.QUOTATION_PAYMENT: {
        const tracking = this.orderDisplayTrackingId;
        return tracking ? `Quotation Order (${tracking})` : 'Quotation Order';
      }

      case PaymentApprovalType.WALLET_CASH_IN:
        return 'E-Wallet Cash-In';

      case PaymentApprovalType.REFUND:
        return 'Refund Request';

      default:
        return this.formatEnum(this.approval.targetType) || 'Target Reference';
    }
  }

  get targetRouterLink(): (string | number)[] | null {
    if (!this.approval) return null;

    switch (this.approval.targetType) {
      case PaymentApprovalType.CUSTOMER_ORDER_PAYMENT:
      case PaymentApprovalType.QUOTATION_PAYMENT:
        return this.approval.targetId ? ['/orders', this.approval.targetId] : null;

      case PaymentApprovalType.REFUND:
        return this.approval.targetId ? ['/requests/refunds', this.approval.targetId] : null;

      case PaymentApprovalType.WALLET_CASH_IN:
        return this.approval.requestedByUserId
          ? ['/customers', this.approval.requestedByUserId]
          : null;

      default:
        return null;
    }
  }

  get targetTitle(): string {
    if (!this.approval) return 'Target Details';
    switch (this.approval.targetType) {
      case PaymentApprovalType.CUSTOMER_ORDER_PAYMENT:
        return 'Customer Order Details';
      case PaymentApprovalType.QUOTATION_PAYMENT:
        return 'Quotation Order Details';
      case PaymentApprovalType.WALLET_CASH_IN:
        return 'Customer Profile & Wallet';
      case PaymentApprovalType.REFUND:
        return 'Refund Request Details';
      default:
        return 'Target Details';
    }
  }

  get targetIcon(): string {
    if (!this.approval) return 'pi pi-tag';
    switch (this.approval.targetType) {
      case PaymentApprovalType.CUSTOMER_ORDER_PAYMENT:
        return 'pi pi-shopping-bag';
      case PaymentApprovalType.QUOTATION_PAYMENT:
        return 'pi pi-file-edit';
      case PaymentApprovalType.WALLET_CASH_IN:
        return 'pi pi-wallet';
      case PaymentApprovalType.REFUND:
        return 'pi pi-replay';
      default:
        return 'pi pi-tag';
    }
  }

  approval: PaymentApproval | null = null;
  approvalId: string | null = null;
  loading = false;

  // E-Wallet Cash-In Approval Dialog
  showApproveDialog = false;
  approvedAmountInput: number | null = null;

  // Decision Note Dialog
  showNoteDialog = false;
  dialogAction: PaymentApprovalStatus.REJECTED | PaymentApprovalStatus.FOR_RESUBMISSION =
    PaymentApprovalStatus.FOR_RESUBMISSION;
  decisionNoteInput = '';

  readonly resubmissionPresets = [
    'Receipt image is cropped; please upload full screenshot showing reference number',
    'Please upload a clearer receipt showing transfer timestamp and recipient bank account',
    'Transaction reference could not be verified on our official bank statement',
    'Payment proof is blurry or unreadable',
  ];

  readonly rejectionPresets = [
    'Amount transferred does not match the payable balance',
    'Destination account does not match official corporate bank details',
    'Duplicate or already redeemed payment proof',
    'Payment not received / invalid bank reference code',
    'Cancelled per customer request',
  ];

  get latestHistory() {
    return this.approval?.histories?.[0] ?? this.approval?.currentStatus ?? null;
  }

  get proofUrl() {
    const entryWithProof = this.approval?.histories?.find(h => !!h.proofUrl);
    return entryWithProof?.proofUrl ?? this.latestHistory?.proofUrl ?? null;
  }

  get decidedBy() {
    return this.latestHistory?.decidedBy ?? null;
  }

  get decidedAt() {
    return this.latestHistory?.decidedAt ?? null;
  }

  get decisionNote() {
    return this.latestHistory?.decisionNote ?? null;
  }

  get destination(): string {
    if (this.approval?.destination) {
      return this.approval.destination;
    }
    const ch = (this.approval?.channel || this.approval?.paymentMethod || '').toUpperCase();
    if (ch.includes('BPI')) return 'BPI';
    if (ch.includes('BDO')) return 'BDO';
    return 'BPI';
  }

  get bankLoginUrl(): string {
    const dest = this.destination.toUpperCase();
    if (dest.includes('BDO')) {
      return 'https://business.bdo.com.ph/fo/login';
    }
    return 'https://online.bpi.com.ph';
  }

  get canDecide() {
    return (
      this.approval?.status === PaymentApprovalStatus.PENDING &&
      this.authService.hasPermission(PermissionAction.PAYMENT_APPROVAL_MANAGE)
    );
  }

  ngOnInit() {
    this.title.setTitle(`Payment Approval Details | ${this.brandThemeService.companyName()}`);
    this.approvalId = this.route.snapshot.paramMap.get('id');
    const stateApproval = history.state?.approval as PaymentApproval | undefined;

    if (stateApproval) {
      this.approval = stateApproval;
    } else if (this.approvalId) {
      this.load();
    }
  }

  load() {
    if (!this.approvalId) return;
    this.loading = true;
    this.api
      .get(this.approvalId)
      .pipe(
        finalize(() => {
          this.loading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (res: PaymentApproval | { data: PaymentApproval }) => {
          const approvalRecord = 'data' in res && res.data ? res.data : (res as PaymentApproval);
          this.approval = approvalRecord;
          this.cdr.detectChanges();
        },
        error: () => {
          this.messageService.add({
            severity: 'error',
            summary: 'Load Failed',
            detail: 'Failed to load payment approval details. Please try again.',
          });
          this.cdr.detectChanges();
        },
      });
  }

  backToList() {
    this.router.navigate(['/payment-approvals']);
  }

  approve() {
    if (!this.approval) return;
    if (this.approval.targetType === PaymentApprovalType.WALLET_CASH_IN) {
      this.approvedAmountInput = Number(this.approval.amount ?? 0);
      this.showApproveDialog = true;
      return;
    }

    const orderAmount = this.approval.amount;
    const amountStr = orderAmount
      ? `₱ ${Number(orderAmount).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`
      : '';
    const amountNote = amountStr ? ` for <b>${amountStr}</b>` : '';

    this.confirmationService.confirm({
      message: `Are you sure you want to <b>APPROVE</b> this payment${amountNote}? This will finalize the transaction and update the customer order status.`,
      header: 'Confirm Payment Approval',
      icon: 'pi pi-check-circle',
      rejectButtonProps: { label: 'Cancel', severity: 'secondary', outlined: true },
      acceptButtonProps: { label: 'Confirm Approve', severity: 'success' },
      accept: () => this.decide(PaymentApprovalStatus.APPROVED),
    });
  }

  confirmApproveCashIn() {
    if (!this.approvedAmountInput || this.approvedAmountInput <= 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Invalid Amount',
        detail: 'Please specify a valid top-up amount greater than 0.',
      });
      return;
    }
    const amount = this.approvedAmountInput;
    this.showApproveDialog = false;
    this.decide(PaymentApprovalStatus.APPROVED, undefined, amount);
  }

  openRejectDialog() {
    this.dialogAction = PaymentApprovalStatus.REJECTED;
    this.decisionNoteInput = '';
    this.showNoteDialog = true;
  }

  openResubmissionDialog() {
    this.dialogAction = PaymentApprovalStatus.FOR_RESUBMISSION;
    this.decisionNoteInput = '';
    this.showNoteDialog = true;
  }

  selectPreset(preset: string) {
    this.decisionNoteInput = preset;
  }

  submitDecisionDialog() {
    if (!this.decisionNoteInput.trim()) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Reason Required',
        detail: 'Please enter or select a note for the customer.',
      });
      return;
    }
    const note = this.decisionNoteInput.trim();
    this.showNoteDialog = false;
    this.decide(this.dialogAction, note);
  }

  private decide(
    decision:
      | PaymentApprovalStatus.APPROVED
      | PaymentApprovalStatus.REJECTED
      | PaymentApprovalStatus.FOR_RESUBMISSION,
    note?: string,
    amount?: number
  ) {
    if (!this.approvalId) return;
    this.loading = true;
    this.api
      .decide(this.approvalId, { decision, note, amount })
      .pipe(
        finalize(() => {
          this.loading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (res: PaymentApproval | { message: string; data: PaymentApproval }) => {
          const approvalRecord = 'data' in res && res.data ? res.data : (res as PaymentApproval);
          this.approval = approvalRecord;
          let summary = 'Payment Approved';
          let detail = 'The payment was approved successfully.';
          let severity = 'success';

          if (
            decision === PaymentApprovalStatus.APPROVED &&
            this.approval?.targetType === PaymentApprovalType.WALLET_CASH_IN
          ) {
            const creditedAmt = amount ?? Number(this.approval.amount ?? 0);
            detail = `E-Wallet top-up of ₱ ${creditedAmt.toLocaleString('en-PH', { minimumFractionDigits: 2 })} has been credited to the customer's account.`;
          } else if (decision === PaymentApprovalStatus.REJECTED) {
            summary = 'Payment Rejected';
            detail = 'The payment request was rejected with your feedback note.';
            severity = 'warn';
          } else if (decision === PaymentApprovalStatus.FOR_RESUBMISSION) {
            summary = 'Resubmission Requested';
            detail = 'The customer has been notified to resubmit proof with your feedback.';
            severity = 'info';
          }

          this.messageService.add({
            severity,
            summary,
            detail,
          });
          this.cdr.detectChanges();
        },
        error: (err: HttpErrorResponse | Error) => {
          let detail = 'Failed to update the payment approval decision. Please try again.';
          if ('error' in err && err.error) {
            detail = err.error.message || (typeof err.error === 'string' ? err.error : detail);
          } else if (err.message) {
            detail = err.message;
          }
          this.messageService.add({
            severity: 'error',
            summary: 'Action Failed',
            detail,
          });
          this.cdr.detectChanges();
        },
      });
  }

  formatEnum(value: string | null | undefined): string {
    if (!value) return '-';
    return value
      .split('_')
      .map(chunk => chunk[0].toUpperCase() + chunk.slice(1).toLowerCase())
      .join(' ');
  }

  getProofUrl(url: unknown): string | null {
    if (!url || typeof url !== 'string') return null;
    if (url.startsWith('http')) return url;

    let base = environment.apiUrl;
    if (base.endsWith('/api')) {
      base = base.substring(0, base.length - 4);
    } else if (base.endsWith('/api/')) {
      base = base.substring(0, base.length - 5);
    }

    const path = url.startsWith('/') ? url : '/' + url;
    return base + path;
  }
}
