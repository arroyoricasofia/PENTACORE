import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { TagModule } from 'primeng/tag';
import { DialogModule } from 'primeng/dialog';
import { ImageModule } from 'primeng/image';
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

  get orderDisplayTrackingId(): string {
    if (this.approval?.customerOrder?.trackingId) {
      return this.approval.customerOrder.trackingId;
    }
    if (this.approval?.customerOrder?.trackingIdNumber) {
      return `ORD-${String(this.approval.customerOrder.trackingIdNumber).padStart(6, '0')}`;
    }
    return this.approval?.targetId || 'View Order';
  }

  approval: PaymentApproval | null = null;
  approvalId: string | null = null;
  loading = false;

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
      .getAll({ page: 1 })
      .pipe(
        finalize(() => {
          this.loading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: res => {
          this.approval = res.data.find(a => a.id === this.approvalId) ?? null;
          if (!this.approval) {
            this.messageService.add({
              severity: 'warn',
              summary: 'Approval Not Found',
              detail: 'The requested payment approval record could not be found.',
            });
          }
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
    this.confirmationService.confirm({
      message:
        'Are you sure you want to <b>APPROVE</b> this payment? This will finalize the transaction and update the customer account.',
      header: 'Confirm Approval',
      icon: 'pi pi-check-circle',
      rejectButtonProps: { label: 'Cancel', severity: 'secondary', outlined: true },
      acceptButtonProps: { label: 'Confirm Approve', severity: 'success' },
      accept: () => this.decide(PaymentApprovalStatus.APPROVED),
    });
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
    note?: string
  ) {
    if (!this.approvalId) return;
    this.loading = true;
    this.api
      .decide(this.approvalId, { decision, note })
      .pipe(
        finalize(() => {
          this.loading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: res => {
          this.approval = res;
          let summary = 'Payment Approved';
          let detail = 'The payment was approved successfully.';
          let severity = 'success';

          if (decision === PaymentApprovalStatus.REJECTED) {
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
        error: () => {
          this.messageService.add({
            severity: 'error',
            summary: 'Action Failed',
            detail: 'Failed to update the payment approval decision. Please try again.',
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
