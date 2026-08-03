import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { TagModule } from 'primeng/tag';
import { Title } from '@angular/platform-browser';
import { PaymentApprovalStatus, PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { finalize } from 'rxjs';
import {
  PaymentApprovalRecord,
  PaymentApprovalsApiService,
} from '../../services/payment-approvals.api';
import { environment } from '../../../../../environments/environment';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-payment-approval-details-page',
  standalone: true,
  imports: [CommonModule, ButtonModule, MessageModule, TagModule, ConfirmDialogModule],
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

  approval: PaymentApprovalRecord | null = null;
  approvalId: string | null = null;
  loading = false;
  PaymentApprovalStatus = PaymentApprovalStatus;

  ngOnInit() {
    this.title.setTitle(`Payment Approval Details | ${this.brandThemeService.companyName()}`);
    this.approvalId = this.route.snapshot.paramMap.get('id');
    const stateApproval = history.state?.approval as PaymentApprovalRecord | undefined;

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
      .getAll({ page: 1 }) // This is a bit inefficient for a single record but getAll with filter on ID isn't there yet.
      // Actually, let's just use the getAll and find the one.
      // In a real app we'd have a getById.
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
        'Are you sure you want to <b>APPROVE</b> this payment? This will update the system and cannot be reversed.',
      header: 'Confirm Approval',
      icon: 'pi pi-check-circle',
      rejectButtonProps: { label: 'Cancel', severity: 'secondary', outlined: true },
      acceptButtonProps: { label: 'Confirm Approve', severity: 'success' },
      accept: () => this.decide(PaymentApprovalStatus.APPROVED),
    });
  }

  reject() {
    if (!this.approval) return;
    this.confirmationService.confirm({
      message:
        'Are you sure you want to <b>REJECT</b> this payment request? The customer will need to provide a new proof of payment.',
      header: 'Confirm Rejection',
      icon: 'pi pi-exclamation-circle',
      rejectButtonProps: { label: 'Cancel', severity: 'secondary', outlined: true },
      acceptButtonProps: { label: 'Confirm Reject', severity: 'danger' },
      accept: () => this.decide(PaymentApprovalStatus.REJECTED),
    });
  }

  private decide(decision: PaymentApprovalStatus.APPROVED | PaymentApprovalStatus.REJECTED) {
    if (!this.approvalId) return;
    this.loading = true;
    this.api
      .decide(this.approvalId, { decision })
      .pipe(
        finalize(() => {
          this.loading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: res => {
          this.approval = res;
          this.messageService.add({
            severity: decision === PaymentApprovalStatus.APPROVED ? 'success' : 'warn',
            summary:
              decision === PaymentApprovalStatus.APPROVED ? 'Payment Approved' : 'Payment Rejected',
            detail:
              decision === PaymentApprovalStatus.APPROVED
                ? 'The payment was approved successfully.'
                : 'The payment was rejected successfully.',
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

  formatEnum(value: string | undefined): string {
    if (!value) return '-';
    return value
      .split('_')
      .map(chunk => chunk[0].toUpperCase() + chunk.slice(1))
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
