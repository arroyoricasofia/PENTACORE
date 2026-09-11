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
import { SelectModule } from 'primeng/select';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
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
import { UpdateDiscrepancyReportRequest } from '@pentacore/validators';

import { DiscrepancyReportsApiService } from '../../services/discrepancy-reports-api';
import { AccountsApiService } from '../../../accounts/services/accounts-api';
import { AuthService } from '../../../../core/services/auth-service';
import { getImageUrl } from '../../../../core/services/get-image-url';
import { SelectItemModal, SelectedItem } from '../../../../shared/components/select-item-modal/select-item-modal';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';
import { isImageFile } from '../../../../shared/utils/file-validation';

interface ExtendedDiscrepancyReport extends DiscrepancyReport {
  attachments?: FileDto[] | null;
}

interface EditableDiscrepancyItem {
  id: string;
  variationId: number;
  productName: string;
  variant: string;
  sku: string;
  unit: string;
  semiDamaged: number;
  damaged: number;
  sourceSupply: string;
  status?: number;
}

interface EditableDiscrepancyAttachment {
  id: string;
  name: string | null;
  size: string;
  uploading: boolean;
  url?: string;
  key?: string | null;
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
    SelectModule,
    InputNumberModule,
    InputTextModule,
    SelectItemModal,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './discrepancy-reports-details-page.html',
  styleUrl: './discrepancy-reports-details-page.scss',
})
export class DiscrepancyReportsDetailsPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private api = inject(DiscrepancyReportsApiService);
  private accountsApi = inject(AccountsApiService);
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

  // Edit Mode variables
  isEditing = signal<boolean>(false);
  editableDescription = '';
  editableReason: DiscrepancyReportReason | '' = '';
  editableSupervisor = '';
  editablePallet: number | null = null;
  editableItems = signal<EditableDiscrepancyItem[]>([]);
  editableAttachments = signal<EditableDiscrepancyAttachment[]>([]);
  supervisorOptions = signal<{ label: string; value: string }[]>([]);
  showItemsModal = false;
  reasonOptions = Object.values(DiscrepancyReportReason).map(val => ({
    label: this.getReasonLabel(val),
    value: val,
  }));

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
    return (
      (r?.status === DiscrepancyReportStatus.PENDING ||
        r?.status === DiscrepancyReportStatus.PENDING_RECEIPT) &&
      r?.createdBy === user?.id
    );
  });

  get isPending(): boolean {
    return this.report()?.status === DiscrepancyReportStatus.PENDING;
  }

  get isPendingReceipt(): boolean {
    return this.report()?.status === DiscrepancyReportStatus.PENDING_RECEIPT;
  }

  get items(): DiscrepancyReportItem[] {
    return this.report()?.items ?? [];
  }

  get attachments(): FileDto[] {
    return this.report()?.attachments ?? [];
  }

  // ── Lifecycle ─────────────────────────────────────────────
  ngOnInit(): void {
    this.titleService.setTitle(`Discrepancy Report Details | ${this.brandThemeService.companyName()}`);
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

  // ── Edit Mode Handlers ─────────────────────────────────────
  startEditing(): void {
    const r = this.report();
    if (!r) return;

    this.editableDescription = r.description || '';
    this.editableReason = r.reason || '';
    this.editableSupervisor = r.warehouseSupervisor || '';
    this.editablePallet = r.pallet ?? null;

    const mapped = (r.items || []).map((item, index) => ({
      id: `existing-${index}`,
      variationId: item.variationId,
      productName: item.variation?.product?.name || 'Unknown Product',
      variant: item.variation?.name || 'N/A',
      sku: item.variation?.sku || 'N/A',
      unit: (item.variation?.product as { measurement?: string })?.measurement || 'pcs',
      semiDamaged: item.semiDamaged,
      damaged: item.damaged,
      sourceSupply: item.sourceSupply || 'good',
      status: item.status || 1,
    }));
    this.editableItems.set(mapped);
    this.editableAttachments.set(
      (r.attachments || []).map(a => ({
        id: a.id,
        name: a.originalFilename || a.key,
        size: a.size ? (a.size / (1024 * 1024)).toFixed(2) + ' MB' : '',
        uploading: false,
        url: a.url,
      }))
    );

    if (r.warehouseId) {
      this.loadSupervisorsForWarehouse(r.warehouseId);
    }

    this.isEditing.set(true);
    this.cdr.detectChanges();
  }

  cancelEditing(): void {
    this.isEditing.set(false);
    this.cdr.detectChanges();
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const rawFiles = Array.from(input.files);
    const validImageFiles: File[] = [];

    rawFiles.forEach(file => {
      if (!isImageFile(file)) {
        this.messageService.add({
          severity: 'error',
          summary: 'Invalid File Type',
          detail: `"${file.name}" is not a supported image. Only JPG, PNG, and WEBP photos are allowed.`,
        });
      } else {
        validImageFiles.push(file);
      }
    });

    if (validImageFiles.length === 0) {
      input.value = '';
      return;
    }

    if (this.editableAttachments().length + validImageFiles.length > 8) {
      this.messageService.add({
        severity: 'error',
        summary: 'Limit Exceeded',
        detail: 'You can upload a maximum of 8 attachments.',
      });
      input.value = '';
      return;
    }

    validImageFiles.forEach(file => {
      const sizeStr = (file.size / (1024 * 1024)).toFixed(2) + ' MB';

      const att: {
        id: string;
        name: string;
        size: string;
        uploading: boolean;
        url?: string;
      } = {
        id: '',
        name: file.name,
        size: sizeStr,
        uploading: true,
        url: '',
      };

      const nextAtts = [...this.editableAttachments(), att];
      this.editableAttachments.set(nextAtts);
      this.cdr.detectChanges();

      this.api.uploadAttachment(file).subscribe({
        next: res => {
          att.uploading = false;
          att.id = res.fileId;
          att.url = res.url;
          this.editableAttachments.set([...this.editableAttachments()]);
          this.cdr.detectChanges();
        },
        error: err => {
          att.uploading = false;
          this.editableAttachments.set(this.editableAttachments().filter(a => a !== att));
          this.messageService.add({
            severity: 'error',
            summary: 'Upload Failed',
            detail: `Failed to upload "${file.name}": ${err.error?.message || err.message}`,
          });
          this.cdr.detectChanges();
        },
      });
    });

    input.value = '';
  }

  removeAttachment(idx: number): void {
    const nextAtts = [...this.editableAttachments()];
    nextAtts.splice(idx, 1);
    this.editableAttachments.set(nextAtts);
    this.cdr.detectChanges();
  }

  private loadSupervisorsForWarehouse(warehouseId: string): void {
    this.supervisorOptions.set([]);
    this.accountsApi.getAccounts({
      warehouses: [warehouseId], pageSize: 100, page: 1,
      role: undefined,
      scope: undefined,
      specificWarehouseOnly: false,
      search: undefined,
      status: undefined
    }).subscribe({
      next: (res) => {
        const usersList = res.data ?? [];
        this.supervisorOptions.set(
          usersList.map(u => ({
            label: u.name || `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email,
            value: u.id!,
          }))
        );
        this.cdr.detectChanges();
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load supervisor options.',
        });
      },
    });
  }

  onChooseItem(): void {
    this.showItemsModal = true;
  }

  onItemsSelected(selected: SelectedItem[]): void {
    const current = this.editableItems();
    const nextItems = [...current];
    selected.forEach(item => {
      const exists = nextItems.some(existing => existing.variationId === item.variationId);
      if (!exists) {
        nextItems.push({
          id: `new-${Date.now()}-${item.variationId}`,
          variationId: item.variationId,
          productName: item.productName,
          variant: item.variant,
          sku: item.sku,
          unit: item.unit,
          semiDamaged: 0,
          damaged: 0,
          sourceSupply: 'good',
        });
      }
    });
    this.editableItems.set(nextItems);
    this.cdr.detectChanges();
  }

  removeEditableItem(itemId: string): void {
    this.editableItems.set(this.editableItems().filter(i => i.id !== itemId));
    this.cdr.detectChanges();
  }

  saveChanges(): void {
    const r = this.report();
    if (!r) return;

    if (!this.editableReason || !this.editableSupervisor) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Error',
        detail: 'Please fill in Reason and Warehouse Supervisor.',
      });
      return;
    }

    if (this.editableItems().length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Error',
        detail: 'Please add at least one item.',
      });
      return;
    }

    if (!this.editableItems().every(item => item.semiDamaged > 0 || item.damaged > 0)) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Error',
        detail: 'Each item must have a positive quantity for semi-damaged or damaged stock.',
      });
      return;
    }

    this.isSubmitting.set(true);
    this.cdr.detectChanges();

    const dto: UpdateDiscrepancyReportRequest = {
      reason: this.editableReason as DiscrepancyReportReason,
      description: this.editableDescription.trim() || null,
      warehouseSupervisorId: this.editableSupervisor,
      pallet: this.editablePallet,
      attachmentIds: this.editableAttachments().map(a => a.id).filter(id => !!id),
      items: this.editableItems().map(item => ({
        variationId: item.variationId,
        semiDamaged: item.semiDamaged,
        damaged: item.damaged,
        sourceSupply: item.sourceSupply as 'good' | 'semi_damaged',
        status: item.status || 1,
      })),
    };

    this.api.update(r.id, dto).subscribe({
      next: updated => {
        this.isSubmitting.set(false);
        this.isEditing.set(false);
        this.report.set(updated as ExtendedDiscrepancyReport);
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Discrepancy report updated successfully.',
        });
        this.cdr.detectChanges();
      },
      error: (err: HttpErrorResponse) => {
        this.isSubmitting.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Update Failed',
          detail: err.error?.message || 'Failed to update discrepancy report.',
        });
        this.cdr.detectChanges();
      },
    });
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
      case DiscrepancyReportStatus.PENDING_RECEIPT:
        return 'chipPendingReceipt';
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
      case DiscrepancyReportStatus.PENDING_RECEIPT:
        return 'Pending Receipt';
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
      case DiscrepancyReportStatus.PENDING_RECEIPT:
        return 'dotPurple';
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
