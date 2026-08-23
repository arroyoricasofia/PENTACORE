import { Title } from '@angular/platform-browser';
import { Component, OnInit, OnDestroy, inject, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { DialogModule } from 'primeng/dialog';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputNumberModule } from 'primeng/inputnumber';
import { TextareaModule } from 'primeng/textarea';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { RadioButtonModule } from 'primeng/radiobutton';
import { InputTextModule } from 'primeng/inputtext';
import { ImageModule } from 'primeng/image';
import { RefundsStore } from '../../../store/refunds.store';
import { RefundRequestStatus, RefundType, SupplyType, PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../../core/services/auth-service';
import { getImageUrl } from '../../../../../core/services/get-image-url';
import { TransmitService } from '../../../../../shared/services/transmit.service';
import { Subscription } from 'rxjs';
import {BrandThemeService} from '../../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-request-details-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    ButtonModule,
    SelectModule,
    ConfirmDialogModule,
    DialogModule,
    InputGroupModule,
    InputGroupAddonModule,
    InputNumberModule,
    TextareaModule,
    ToastModule,
    RadioButtonModule,
    InputTextModule,
    ImageModule,
  ],
  providers: [MessageService],
  templateUrl: './request-details-page.html',
  styleUrl: './request-details-page.scss',
})
export class RequestDetailsPage implements OnInit, OnDestroy {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  protected authService = inject(AuthService);
  private transmitService = inject(TransmitService);

  readonly PermissionAction = PermissionAction;
  readonly getImageUrl = getImageUrl;

  readonly store = inject(RefundsStore);

  requestId: number | null = null;
  showApproveDialog = false;
  showRejectDialog = false;
  showConfirmPayoutDialog = false;

  approveRefundAmount: number | null = null;
  rejectReason = '';

  // Confirm Payout state
  payoutMethod: 'wallet' | 'xendit' | 'manual' = 'wallet';
  payoutNote = '';

  /** Tracks whether the employee has modified any dialog field. */
  isDirty = false;

  /** True after a Xendit payout is submitted; cleared only when the webhook confirms or fails. */
  awaitingXenditConfirmation = false;

  private transmitSub: Subscription | null = null;

  readonly conditionOptions = [
    { label: 'Good', value: SupplyType.GOOD },
    { label: 'Semi-Damaged', value: SupplyType.SEMI_DAMAGED },
    { label: 'Damaged', value: SupplyType.DAMAGED },
  ];

  readonly statusOptions = [
    { label: 'Pending', value: RefundRequestStatus.PENDING },
    { label: 'Under Review', value: RefundRequestStatus.UNDER_REVIEW },
    { label: 'Accepted', value: RefundRequestStatus.APPROVED },
    { label: 'Awaiting Return', value: RefundRequestStatus.AWAITING_RETURN },
    { label: 'Awaiting Payout', value: RefundRequestStatus.AWAITING_PAYOUT },
    { label: 'Rejected', value: RefundRequestStatus.REJECTED },
    { label: 'Completed', value: RefundRequestStatus.COMPLETED },
  ];

  constructor() {
    effect(() => {
      const action = this.store.lastAction();
      if (!action) return;

      if (action === 'approve') {
        this.messageService.add({
          severity: 'success',
          summary: 'Request Approved',
          detail: `Refund of ₱${this.approveRefundAmount ?? this.store.selectedRefund()?.totalRefund ?? 0} has been processed successfully.`,
          life: 4000,
        });
      } else if (action === 'reject') {
        this.messageService.add({
          severity: 'warn',
          summary: 'Request Rejected',
          detail: 'The request has been rejected.',
          life: 4000,
        });
      } else if (action === 'confirmPayout') {
        const isXendit = this.payoutMethod === 'xendit';
        if (isXendit) {
          // Don't show success yet — wait for Xendit webhook to confirm
          this.awaitingXenditConfirmation = true;
        } else {
          this.messageService.add({
            severity: 'success',
            summary: 'Payout Confirmed',
            detail: 'The refund payout has been processed successfully.',
            life: 6000,
          });
        }
      }
      this.store.clearLastAction();
    });

    effect(() => {
      const err = this.store.error();
      if (err) {
        this.messageService.add({
          severity: 'error',
          summary: 'Action Failed',
          detail: err,
          life: 6000,
        });
        this.store.clearError();
      }
    });

    // ASSIGNMENT TRIGGER: Automatically mark a PENDING refund as UNDER_REVIEW when viewed.
    effect(() => {
      const refund = this.store.selectedRefund();
      if (refund) {
        if (refund.status === RefundRequestStatus.PENDING) {
          this.store.markAsUnderReview(Number(refund.id));
        }
        this.awaitingXenditConfirmation = !!(refund.status === RefundRequestStatus.AWAITING_PAYOUT && refund.payoutConfirmedBy);
      }
    });
  }

  ngOnInit() {
    this.titleService.setTitle(`Request Details | ${this.brandThemeService.companyName()}`);
    const idParam = this.route.snapshot.paramMap.get('request_id');
    if (idParam) {
      this.requestId = Number(idParam);
      this.store.loadById(this.requestId);

      interface RefundUpdateEvent {
        status: RefundRequestStatus;
        error?: string;
      }

      // Subscribe to real-time update events for this refund request
      this.transmitSub = this.transmitService
        .subscribe<RefundUpdateEvent>(`refunds/${this.requestId}`)
        .subscribe(event => {
          if (event.status === RefundRequestStatus.COMPLETED) {
            this.awaitingXenditConfirmation = false;
            this.messageService.add({
              severity: 'success',
              summary: 'Payout Confirmed',
              detail: 'The refund payout has been processed successfully.',
              life: 6000,
            });
            this.store.refresh();
          } else if (event.status === RefundRequestStatus.AWAITING_PAYOUT && event.error) {
            this.awaitingXenditConfirmation = false;
            this.messageService.add({
              severity: 'error',
              summary: 'Payout Failed',
              detail: `The refund payout failed: ${event.error}`,
              life: 6000,
            });
            this.store.refresh();
          }
        });
    }
  }

  ngOnDestroy() {
    if (this.requestId) {
      this.transmitService.unsubscribe(`refunds/${this.requestId}`);
    }
    if (this.transmitSub) {
      this.transmitSub.unsubscribe();
    }
  }

  get request() {
    return this.store.selectedRefund();
  }

  /** True only when the current status allows employee action. */
  get canAct(): boolean {
    const s = this.request?.status;
    return s === RefundRequestStatus.PENDING || s === RefundRequestStatus.UNDER_REVIEW;
  }

  get canConfirmReturn(): boolean {
    return this.request?.status === RefundRequestStatus.AWAITING_RETURN;
  }

  get canConfirmPayout(): boolean {
    return (
      this.request?.status === RefundRequestStatus.AWAITING_PAYOUT &&
      !this.request?.payoutConfirmedByUser
    );
  }

  /**
   * True when the refund's associated order is an agent-generated quotation
   * (not a storefront direct-checkout order). Quotation orders are paid
   * offline and do not support E-Wallet cashouts.
   */
  get isQuotation(): boolean {
    const order = this.request?.order;
    if (!order) return false;
    // Quotations are always created by agents — agentId is the reliable discriminator.
    // Store (direct-checkout) orders always have agentId = null.
    return !!(order.agentId);
  }

  getTypeLabel(type: string): string {
    return type === RefundType.FULL ? 'Full Refund' : 'Partial Refund';
  }

  getCleanVariationName(
    variationName: string | undefined | null,
    productName: string | undefined | null
  ): string {
    if (!variationName) return 'Default';
    if (!productName) return variationName;

    const vLower = variationName.toLowerCase().trim();
    const pLower = productName.toLowerCase().trim();

    if (vLower === pLower) {
      return 'Default';
    }

    if (vLower.startsWith(pLower)) {
      let cleaned = variationName.slice(productName.length).trim();
      if (cleaned.startsWith('—') || cleaned.startsWith('-') || cleaned.startsWith(':')) {
        cleaned = cleaned.slice(1).trim();
      }
      return cleaned || 'Default';
    }

    return variationName;
  }

  getRefundMethodLabel(method: string | null | undefined): string {
    if (!method) return 'TBD';
    // Quotation orders are always refunded offline — never via E-Wallet
    if (this.isQuotation) return 'Original Payment Method (Manual)';
    if (method === 'wallet') return 'Pentacore E-Wallet';
    if (method === 'xendit') return 'Original Payment Method';
    if (method === 'saved_payment_method') return 'Saved Payment Method';
    return method;
  }

  getStatusLabel(status: string): string {
    if (status === RefundRequestStatus.AWAITING_PAYOUT && this.request?.payoutConfirmedBy) {
      return 'Payout Processing';
    }
    const option = this.statusOptions.find(o => o.value === status);
    return option ? option.label : status;
  }

  getStatusPillClass(status: string): string {
    if (status === RefundRequestStatus.AWAITING_PAYOUT && this.request?.payoutConfirmedBy) {
      return 'pill-ongoing';
    }
    switch (status) {
      case RefundRequestStatus.APPROVED:
        return 'pill-accepted';
      case RefundRequestStatus.COMPLETED:
        return 'pill-completed';
      case RefundRequestStatus.AWAITING_PAYOUT:
        return 'pill-payout';
      case RefundRequestStatus.AWAITING_RETURN:
      case RefundRequestStatus.PENDING:
      case RefundRequestStatus.UNDER_REVIEW:
        return 'pill-ongoing';
      case RefundRequestStatus.REJECTED:
        return 'pill-rejected';
      default:
        return '';
    }
  }

  getConditionLabel(condition: string | null): string {
    if (!condition) return '—';
    return this.conditionOptions.find(c => c.value === condition)?.label ?? condition;
  }

  getConditionClass(condition: string | null): string {
    switch (condition) {
      case SupplyType.GOOD:
        return 'condition-good';
      case SupplyType.SEMI_DAMAGED:
        return 'condition-semi';
      case SupplyType.DAMAGED:
        return 'condition-damaged';
      default:
        return '';
    }
  }

  onApprove() {
    this.approveRefundAmount = Number(this.request?.totalRefund || 0);
    this.isDirty = false;
    this.showApproveDialog = true;
  }

  onReject() {
    this.rejectReason = '';
    this.isDirty = false;
    this.showRejectDialog = true;
  }

  get orderPaymentChannelLabel(): string {
    const order = this.request?.order;
    const channel = order?.channelCode;
    const methodType = order?.paymentMethodType;

    if (channel) return channel;
    if (methodType && methodType !== 'MANUAL') return methodType.replace(/_/g, ' ');
    if (this.request?.notes?.includes('Saved Payment Method:')) {
      return this.request.notes.replace('Saved Payment Method: ', '');
    }
    return 'Bank Transfer / Cash';
  }

  get originalPaymentMethodLabel(): string {
    const order = this.request?.order;
    const channel = order?.channelCode;
    const methodType = order?.paymentMethodType;

    if (channel) {
      return `Manual Payment (${channel})`;
    }
    if (methodType && methodType !== 'MANUAL') {
      const formatted = methodType.replace(/_/g, ' ');
      return `Manual Payment (${formatted})`;
    }
    if (this.request?.refundMethod === 'saved_payment_method' && this.request?.notes) {
      const cleanNotes = this.request.notes.replace('Saved Payment Method: ', '');
      return `Manual Payment (${cleanNotes})`;
    }
    return 'Manual Payment (Original Payment Method)';
  }

  onConfirmPayout() {
    const preferredMethod = this.request?.refundMethod;

    if (this.isQuotation) {
      // Quotation orders cannot use E-Wallet — always default to manual/offline
      this.payoutMethod = 'manual';
    } else if (preferredMethod === 'wallet') {
      this.payoutMethod = 'wallet';
    } else {
      this.payoutMethod = 'manual';
    }

    this.payoutNote = '';
    this.isDirty = false;
    this.showConfirmPayoutDialog = true;
  }

  confirmApprove() {
    if (!this.requestId) return;
    this.store.approve({
      id: this.requestId,
      refundMethod: this.request?.refundMethod || undefined,
      totalRefund: this.approveRefundAmount ?? undefined,
    });
    this.showApproveDialog = false;
    this.isDirty = false;
  }

  confirmReject() {
    if (!this.requestId) return;
    this.store.reject({
      id: this.requestId,
      reason: this.rejectReason || undefined,
    });
    this.showRejectDialog = false;
    this.isDirty = false;
  }

  submitConfirmPayout() {
    if (!this.requestId) return;
    this.store.confirmPayout({
      id: this.requestId,
      payload: {
        // Quotation orders are always paid offline — guard against E-Wallet slip-through
        payoutMethod: this.isQuotation ? 'manual' : this.payoutMethod,
        payoutNote: this.payoutNote || undefined,
      },
    });
    this.showConfirmPayoutDialog = false;
    this.isDirty = false;
  }

  onBack() {
    if (!this.isDirty) {
      this.router.navigate(['requests/refunds']);
      return;
    }
    this.confirmationService.confirm({
      message: 'Are you sure you want to go back? Any unsaved changes will be lost.',
      header: 'Leave this page?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, go back',
      rejectLabel: 'Stay',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.router.navigate(['requests/refunds']);
      },
    });
  }

  goToReceiving() {
    this.router.navigate(['/receiving']);
  }
}
