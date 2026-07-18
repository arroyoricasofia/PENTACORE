import { Title, DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Component, OnInit, inject, signal, ChangeDetectorRef, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { TextareaModule } from 'primeng/textarea';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { SkeletonModule } from 'primeng/skeleton';
import { ToastModule } from 'primeng/toast';
import { MessageModule } from 'primeng/message';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { MessageService, ConfirmationService } from 'primeng/api';

import {
  DiscrepancyReport,
  DiscrepancyReportItem,
  DiscrepancyReportStatus,
  DiscrepancyReportReason,
  User,
  PermissionAction,
  FileDto,
} from '@pentacore/models';

import { DiscrepancyReportsApiService } from '../../services/discrepancy-reports-api';
import { AuthService } from '../../../../core/services/auth-service';
import { getImageUrl } from '../../../../core/services/get-image-url';

interface ExtendedDiscrepancyReport extends DiscrepancyReport {
  attachments?: FileDto[] | null;
}

@Component({
  selector: 'app-discrepancy-reports-details-page',
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    TableModule,
    TextareaModule,
    ProgressSpinnerModule,
    ToastModule,
    ConfirmDialogModule,
    DialogModule,
    MessageModule,
    SkeletonModule,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './discrepancy-reports-details-page.html',
  styleUrl: './discrepancy-reports-details-page.scss',
})
export class DiscrepancyReportsDetailsPage implements OnInit {
  private titleService = inject(Title);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private api = inject(DiscrepancyReportsApiService);
  private messageService = inject(MessageService);
  protected authService = inject(AuthService);
  private confirmationService = inject(ConfirmationService);
  private sanitizer = inject(DomSanitizer);
  private cdr = inject(ChangeDetectorRef);
  protected PermissionAction = PermissionAction;
  protected getImageUrl = getImageUrl;

  // ── State (Signals) ───────────────────────────────────────
  report = signal<ExtendedDiscrepancyReport | null>(null);
  isLoading = signal<boolean>(false);
  isSubmitting = signal<boolean>(false);
  errorMessage = signal<string | null>(null);

  remarks = '';
  selectedAction: 'approve' | 'reject' | null = null;

  // Previews
  showPreviewModal = false;
  previewUrl = '';
  safePreviewUrl: SafeResourceUrl | null = null;
  previewType: 'image' | 'video' | 'pdf' | 'other' = 'other';
  previewTitle = '';

  canCancel = computed(() => {
    const r = this.report();
    const user = this.authService.currentUser();
    return r?.status === DiscrepancyReportStatus.PENDING && r?.createdBy === user?.id;
  });

  get isPending(): boolean {
    return this.report()?.status === DiscrepancyReportStatus.PENDING;
  }

  get items(): DiscrepancyReportItem[] {
    return this.report()?.items ?? [];
  }

  get attachments(): FileDto[] {
    return this.report()?.attachments ?? [];
  }

  // ── Lifecycle ─────────────────────────────────────────────
  ngOnInit(): void {
    this.titleService.setTitle('Discrepancy Report Details | Pentacore');
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.loadReport(id);
    }
  }

  loadReport(id: string): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.cdr.detectChanges();

    this.api.get(id).subscribe({
      next: res => {
        this.report.set(res as ExtendedDiscrepancyReport);
        this.isLoading.set(false);
        this.cdr.detectChanges();
      },
      error: (err: HttpErrorResponse) => {
        console.error('[DiscrepancyDetails] load error:', err);
        const msg = err.error?.message || err.message || 'Failed to load report details';
        this.errorMessage.set(msg);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: msg,
          life: 4000,
        });
        this.isLoading.set(false);
        this.cdr.detectChanges();
      },
    });
  }

  // ── Action Handlers ───────────────────────────────────────
  onApprove(): void {
    this.selectedAction = 'approve';
  }

  onReject(): void {
    this.selectedAction = 'reject';
  }

  onConfirmAction(): void {
    if (!this.report() || !this.selectedAction) return;

    this.isSubmitting.set(true);
    this.cdr.detectChanges();

    const id = this.report()!.id;
    const apiCall =
      this.selectedAction === 'approve'
        ? this.api.approve(id, this.remarks.trim() || undefined)
        : this.api.reject(id, this.remarks.trim() || undefined);

    apiCall.subscribe({
      next: () => {
        this.isSubmitting.set(false);
        const toastParam = this.selectedAction === 'approve' ? 'approved' : 'rejected';
        this.router.navigate(['/discrepancies'], {
          queryParams: {
            toast: toastParam,
          },
        });
      },
      error: (err: HttpErrorResponse) => {
        this.isSubmitting.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Action Failed',
          detail: err.error?.message || `Failed to ${this.selectedAction} discrepancy report.`,
          life: 4000,
        });
        this.cdr.detectChanges();
      },
    });
  }

  onCancelReport(): void {
    const id = this.report()?.id;
    if (!id) return;

    this.confirmationService.confirm({
      message: 'Are you sure you want to cancel and delete this discrepancy report? This action cannot be undone.',
      header: 'Cancel Discrepancy Report',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, Cancel It',
      rejectLabel: 'No, Keep It',
      acceptButtonStyleClass: 'p-button-danger p-button-text',
      rejectButtonStyleClass: 'p-button-text p-button-secondary',
      accept: () => {
        this.isLoading.set(true);
        this.cdr.detectChanges();

        this.api.delete(id).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Deleted',
              detail: 'Report has been successfully cancelled and removed.',
              life: 3000,
            });
            setTimeout(() => {
              this.router.navigate(['/discrepancies']);
            }, 500);
          },
          error: () => {
            this.isLoading.set(false);
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Failed to cancel discrepancy report.',
              life: 4000,
            });
            this.cdr.detectChanges();
          },
        });
      },
    });
  }

  onBack(): void {
    this.router.navigate(['/discrepancies']);
  }

  // ── Preview Handlers ──────────────────────────────────────
  protected getFileType(filename: string): 'image' | 'video' | 'pdf' | 'other' {
    const ext = filename.split('.').pop()?.toLowerCase() || '';
    if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'].includes(ext)) return 'image';
    if (['mp4', 'webm', 'ogg', 'mov'].includes(ext)) return 'video';
    if (ext === 'pdf') return 'pdf';
    return 'other';
  }

  previewAttachment(file: FileDto): void {
    this.previewUrl = getImageUrl(file.url);
    this.safePreviewUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.previewUrl);
    this.previewType = this.getFileType(file.originalFilename ?? file.key ?? '');
    this.previewTitle = file.originalFilename ?? 'Attachment Preview';
    this.showPreviewModal = true;
    this.cdr.detectChanges();
  }

  // ── Display Labels ────────────────────────────────────────
  getReasonLabel(val: DiscrepancyReportReason | string): string {
    const map: Record<string, string> = {
      [DiscrepancyReportReason.MISHANDLED]: 'Mishandled',
      [DiscrepancyReportReason.DAMAGED_IN_TRANSIT]: 'Damaged in Transit',
      [DiscrepancyReportReason.DAMAGED_DURING_LOADING]: 'Damaged During Loading',
      [DiscrepancyReportReason.DAMAGED_DURING_UNLOADING]: 'Damaged During Unloading',
      [DiscrepancyReportReason.DAMAGED_DURING_STORAGE]: 'Damaged During Storage',
      [DiscrepancyReportReason.FOUND_DAMAGED]: 'Found Damaged',
      [DiscrepancyReportReason.DEFECTIVE_ON_ARRIVAL]: 'Defective on Arrival',
      [DiscrepancyReportReason.PACKAGING_FAILURE]: 'Packaging Failure',
      [DiscrepancyReportReason.WATER_DAMAGE]: 'Water Damage',
      [DiscrepancyReportReason.PEST_DAMAGE]: 'Pest Damage',
      [DiscrepancyReportReason.EXPIRED]: 'Expired',
      [DiscrepancyReportReason.THEFT_OR_LOSS]: 'Theft or Loss',
      [DiscrepancyReportReason.EQUIPMENT_MALFUNCTION]: 'Equipment Malfunction',
      [DiscrepancyReportReason.OTHER]: 'Other',
    };
    return map[val] ?? val;
  }

  getStatusClass(status: DiscrepancyReportStatus | undefined): string {
    if (!status) return '';
    switch (status) {
      case DiscrepancyReportStatus.PENDING:
        return 'chipPending';
      case DiscrepancyReportStatus.APPROVED:
        return 'chipApproved';
      case DiscrepancyReportStatus.REJECTED:
        return 'chipRejected';
      default:
        return '';
    }
  }

  getStatusLabel(status: DiscrepancyReportStatus | undefined): string {
    if (!status) return '';
    switch (status) {
      case DiscrepancyReportStatus.PENDING:
        return 'For Review';
      case DiscrepancyReportStatus.APPROVED:
        return 'Approved';
      case DiscrepancyReportStatus.REJECTED:
        return 'Rejected';
      default:
        return status;
    }
  }

  getDotClass(status: DiscrepancyReportStatus | undefined): string {
    if (!status) return '';
    switch (status) {
      case DiscrepancyReportStatus.PENDING:
        return 'dotAmber';
      case DiscrepancyReportStatus.APPROVED:
        return 'dotGreen';
      case DiscrepancyReportStatus.REJECTED:
        return 'dotRed';
      default:
        return '';
    }
  }

  getUserName(user: User | null | undefined): string {
    if (!user) return 'N/A';
    return user.name || `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email;
  }

  getFormattedDate(dateStr: string | null | undefined): string {
    if (!dateStr) return 'N/A';
    return new Date(dateStr).toLocaleString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
}
