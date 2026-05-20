import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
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
import { InputTextModule } from 'primeng/inputtext';
import { RadioButtonModule } from 'primeng/radiobutton';
import { RefundsStore } from '../../../store/refunds.store';
import { RefundRequestStatus, RefundType, SupplyType, PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../../core/services/auth-service';
import { getImageUrl } from '../../../../../core/services/get-image-url';
import type { ConfirmReturnItem } from '../../../services/refunds-api.service';

@Component({
  selector: 'app-request-details-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    SelectModule,
    ConfirmDialogModule,
    DialogModule,
    InputGroupModule,
    InputGroupAddonModule,
    InputNumberModule,
    TextareaModule,
    ToastModule,
    InputTextModule,
    RadioButtonModule,
  ],
  providers: [MessageService],
  templateUrl: './request-details-page.html',
  styleUrl: './request-details-page.scss',
})
export class RequestDetailsPage implements OnInit {
  private titleService = inject(Title);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;
  readonly getImageUrl = getImageUrl;

  readonly store = inject(RefundsStore);

  requestId: number | null = null;
  showApproveDialog = false;
  showRejectDialog = false;
  showConfirmReturnDialog = false;
  showConfirmPayoutDialog = false;

  approveRefundAmount: number | null = null;
  approveRefundMethod = '';
  rejectReason = '';

  // Confirm Return state

  itemConditions: Record<number, SupplyType> = {};

  // Confirm Payout state
  payoutMethod: 'wallet' | 'xendit' = 'wallet';
  payoutNote = '';

  /** Tracks whether the employee has modified any dialog field. */
  isDirty = false;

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
      } else if (action === 'confirmReturn') {
        this.messageService.add({
          severity: 'success',
          summary: 'Return Confirmed',
          detail: 'Items received and inventory has been updated. Refund is now awaiting payout.',
          life: 4000,
        });
      } else if (action === 'confirmPayout') {
        this.messageService.add({
          severity: 'success',
          summary: 'Payout Confirmed',
          detail: 'The refund payout has been processed successfully.',
          life: 4000,
        });
      }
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
      }
    });

    // ASSIGNMENT TRIGGER: Automatically mark a PENDING refund as UNDER_REVIEW when viewed.
    effect(() => {
      const refund = this.store.selectedRefund();
      if (refund && refund.status === RefundRequestStatus.PENDING) {
        this.store.markAsUnderReview(Number(refund.id));
      }
    });
  }

  ngOnInit() {
    this.titleService.setTitle('Request Details | Pentacore');
    const idParam = this.route.snapshot.paramMap.get('request_id');
    if (idParam) {
      this.requestId = Number(idParam);
      this.store.loadById(this.requestId);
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
    return this.request?.status === RefundRequestStatus.AWAITING_PAYOUT;
  }

  getTypeLabel(type: string): string {
    return type === RefundType.FULL ? 'Full Refund' : 'Partial Refund';
  }

  getStatusLabel(status: string): string {
    const option = this.statusOptions.find((o) => o.value === status);
    return option ? option.label : status;
  }

  getStatusPillClass(status: string): string {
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
    return this.conditionOptions.find((c) => c.value === condition)?.label ?? condition;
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
    this.approveRefundMethod = this.request?.refundMethod || '';
    this.isDirty = false;
    this.showApproveDialog = true;
  }

  onReject() {
    this.rejectReason = '';
    this.isDirty = false;
    this.showRejectDialog = true;
  }

  onConfirmReturn() {
    // Pre-populate item conditions to GOOD by default
    this.itemConditions = {};
    for (const item of this.request?.items ?? []) {
      this.itemConditions[Number(item.orderItemId)] = SupplyType.GOOD;
    }

    this.isDirty = false;
    this.showConfirmReturnDialog = true;
  }

  onConfirmPayout() {
    this.payoutMethod = 'wallet';
    this.payoutNote = '';
    this.isDirty = false;
    this.showConfirmPayoutDialog = true;
  }

  confirmApprove() {
    if (!this.requestId) return;
    this.store.approve({
      id: this.requestId,
      refundMethod: this.approveRefundMethod || undefined,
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

  submitConfirmReturn() {
    if (!this.requestId) return;

    const items: ConfirmReturnItem[] = (this.request?.items ?? []).map((item) => ({
      orderItemId: Number(item.orderItemId),
      condition: (this.itemConditions[Number(item.orderItemId)] ?? SupplyType.GOOD) as ConfirmReturnItem['condition'],
    }));

    this.store.confirmReturn({
      id: this.requestId,
      payload: {
        items,
      },
    });
    this.showConfirmReturnDialog = false;
    this.isDirty = false;
  }

  submitConfirmPayout() {
    if (!this.requestId) return;
    this.store.confirmPayout({
      id: this.requestId,
      payload: {
        payoutMethod: this.payoutMethod,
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
}
