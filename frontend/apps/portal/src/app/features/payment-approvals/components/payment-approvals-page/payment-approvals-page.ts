import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableModule, TableLazyLoadEvent } from 'primeng/table';
import { SelectModule } from 'primeng/select';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { MessageModule } from 'primeng/message';
import { PaginatorModule } from 'primeng/paginator';
import { Title } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { PaymentApproval, PaymentApprovalStatus, PaymentApprovalType, PaymentChannel, PaymentDestination, PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import { ConfirmationService, MessageService } from 'primeng/api';
import {
  PaymentApprovalsApiService,
} from '../../services/payment-approvals.api';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-payment-approvals-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableModule,
    SelectModule,
    ButtonModule,
    TagModule,
    MessageModule,
    PaginatorModule,
  ],
  providers: [],
  templateUrl: './payment-approvals-page.html',
  styleUrl: './payment-approvals-page.scss',
})
export class PaymentApprovalsPage implements OnInit {
  private readonly title = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private readonly api = inject(PaymentApprovalsApiService);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  protected readonly authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;

  approvals: PaymentApproval[] = [];
  loading = false;
  page = 1;
  first = 0;
  rows = 10;
  total = 0;
  loadError = '';

  selectedType?: PaymentApprovalType;
  selectedStatus?: PaymentApprovalStatus;
  selectedChannel?: PaymentChannel;
  selectedDestination?: PaymentDestination;
  readonly PaymentApprovalStatus = PaymentApprovalStatus;
  readonly PaymentApprovalType = PaymentApprovalType;
  readonly PaymentChannel = PaymentChannel;
  readonly PaymentDestination = PaymentDestination;

  readonly typeOptions = Object.values(PaymentApprovalType).map(value => ({
    label: this.formatEnum(value),
    value,
  }));

  readonly statusOptions = Object.values(PaymentApprovalStatus).map(value => ({
    label: this.formatEnum(value),
    value,
  }));

  readonly channelOptions = Object.values(PaymentChannel).map(value => ({
    label: this.formatEnum(value),
    value,
  }));

  readonly destinationOptions = Object.values(PaymentDestination).map(value => ({
    label: this.formatEnum(value),
    value,
  }));

  ngOnInit() {
    this.title.setTitle(`Payment Approvals | ${this.brandThemeService.companyName()}`);
    this.load();
  }

  load() {
    this.page = Math.floor(this.first / this.rows) + 1;
    this.loading = true;
    this.loadError = '';

    this.api
      .getAll({
        page: this.page,
        pageSize: this.rows,
        targetType: this.selectedType,
        status: this.selectedStatus,
        channel: this.selectedChannel,
        destination: this.selectedDestination,
      })
      .pipe(
        finalize(() => {
          this.loading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: res => {
          this.approvals = Array.isArray(res?.data) ? res.data : [];
          this.total = Number(res?.meta?.total ?? this.approvals.length);
          this.cdr.detectChanges();
        },
        error: () => {
          this.approvals = [];
          this.total = 0;
          this.loadError = 'Failed to load payment approvals. Please try again.';
          this.messageService.add({
            severity: 'error',
            summary: 'Load Failed',
            detail: this.loadError,
          });
          this.cdr.detectChanges();
        },
      });
  }

  onPageChange(event: TableLazyLoadEvent) {
    const oldRows = this.rows;
    this.rows = event.rows ?? this.rows;
    this.first = event.first ?? 0;

    // Reset pagination if page size changed
    if (oldRows !== this.rows) {
      this.first = 0;
    }

    this.load();
  }

  applyFilters() {
    this.first = 0;
    this.page = 1;
    this.load();
  }

  clearFilters() {
    this.selectedType = undefined;
    this.selectedStatus = undefined;
    this.selectedChannel = undefined;
    this.selectedDestination = undefined;
    this.first = 0;
    this.page = 1;
    this.load();
  }

  approve(item: PaymentApproval) {
    this.confirmationService.confirm({
      message: `Are you sure you want to <b>APPROVE</b> this payment request? This action cannot be undone.`,
      header: 'Confirm Approval',
      icon: 'pi pi-exclamation-triangle',
      rejectButtonProps: { label: 'Cancel', severity: 'secondary', outlined: true },
      acceptButtonProps: { label: 'Confirm Approve', severity: 'success' },
      accept: () => {
        this.decide(item.id, PaymentApprovalStatus.APPROVED);
      },
    });
  }

  openDetails(item: PaymentApproval) {
    this.router.navigate(['/payment-approvals', item.id], {
      state: { approval: item },
    });
  }

  statusSeverity(status: PaymentApprovalStatus) {
    switch (status) {
      case PaymentApprovalStatus.APPROVED:
        return 'success';
      case PaymentApprovalStatus.REJECTED:
        return 'danger';
      default:
        return 'warn';
    }
  }

  private decide(
    id: string,
    decision:
      | PaymentApprovalStatus.APPROVED
      | PaymentApprovalStatus.REJECTED
      | PaymentApprovalStatus.FOR_RESUBMISSION
  ) {
    this.loading = true;
    this.api
      .decide(id, { decision })
      .pipe(
        finalize(() => {
          this.loading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: () => {
          this.messageService.add({
            severity: decision === PaymentApprovalStatus.APPROVED ? 'success' : 'warn',
            summary:
              decision === PaymentApprovalStatus.APPROVED ? 'Payment Approved' : 'Payment Rejected',
            detail:
              decision === PaymentApprovalStatus.APPROVED
                ? 'The payment approval request was approved successfully.'
                : 'The payment approval request was rejected successfully.',
          });
          this.load();
        },
        error: () => {
          this.loadError = 'Failed to apply decision. Please try again.';
          this.messageService.add({
            severity: 'error',
            summary: 'Action Failed',
            detail: this.loadError,
          });
          this.cdr.detectChanges();
        },
      });
  }

  public formatEnum(value: string): string {
    return value
      .split('_')
      .map(chunk => (chunk ? chunk[0].toUpperCase() + chunk.slice(1).toLowerCase() : ''))
      .join(' ');
  }
}
