import { Title, DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { TableModule } from 'primeng/table';
import { InputNumberModule } from 'primeng/inputnumber';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { MessageModule } from 'primeng/message';
import { DialogModule } from 'primeng/dialog';
import { ConfirmationService, MessageService } from 'primeng/api';

import {
  DiscrepancyReportReason,
  PermissionAction,
  Warehouse,
} from '@pentacore/models';
import { CreateDiscrepancyReportRequest } from '@pentacore/validators';

import { DiscrepancyReportsApiService } from '../../services/discrepancy-reports-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { AccountsApiService } from '../../../accounts/services/accounts-api';
import { getImageUrl } from '../../../../core/services/get-image-url';
import {
  SelectItemModal,
  SelectedItem,
} from '../../../../shared/components/select-item-modal/select-item-modal';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';
import { isImageFile } from '../../../../shared/utils/file-validation';
import {AuthService} from '../../../../core/services/auth-service';

interface ReportItem {
  id: string;
  variationId: number;
  productName: string;
  variant: string;
  sku: string;
  unit: string;
  stockGood?: number;
  stockSemiDamaged?: number;
  semiDamaged: number;
  damaged: number;
  sourceSupply: 'good' | 'semi_damaged';
}

interface AttachmentEntry {
  id: string;
  name: string;
  size: string;
  uploading: boolean;
  url?: string;
  fileType?: 'image' | 'video' | 'pdf' | 'other';
}

@Component({
  selector: 'app-create-discrepancy-report-page',
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    SelectModule,
    InputTextModule,
    TextareaModule,
    TableModule,
    InputNumberModule,
    ConfirmDialogModule,
    ToastModule,
    MessageModule,
    DialogModule,
    SelectItemModal,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './create-discrepancy-report-page.html',
  styleUrl: './create-discrepancy-report-page.scss',
})
export class CreateDiscrepancyReportPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private api = inject(DiscrepancyReportsApiService);
  private warehouseApi = inject(WarehouseApiService);
  private accountsApi = inject(AccountsApiService);
  private sanitizer = inject(DomSanitizer);
  private cdr = inject(ChangeDetectorRef);
  private authService = inject(AuthService);

  protected getImageUrl = getImageUrl;

  // ── Form State ────────────────────────────────────────────
  selectedWarehouse = '';
  reason: DiscrepancyReportReason | '' = '';
  description = '';
  selectedSupervisor = '';
  pallet: number | null = null;
  reportItems: ReportItem[] = [];

  // Attachment pre-uploads
  attachmentIds: string[] = [];
  attachments: AttachmentEntry[] = [];

  // Preview modals
  showPreviewModal = false;
  previewUrl = '';
  safePreviewUrl: SafeResourceUrl | null = null;
  previewType: 'image' | 'video' | 'pdf' | 'other' = 'other';
  previewTitle = '';

  // Dropdown lists
  warehouseOptions: { label: string; value: string }[] = [];
  supervisorOptions: { label: string; value: string }[] = [];
  reasonOptions = Object.values(DiscrepancyReportReason).map(val => ({
    label: this.getReasonLabel(val),
    value: val,
  }));

  // Modals / Loading
  showItemsModal = false;
  isSubmitting = false;
  isLoadingWarehouses = false;
  isLoadingSupervisors = false;
  submitted = false;

  private nextItemId = 1;

  // ── Validation Helpers ────────────────────────────────────
  get isWarehouseInvalid(): boolean {
    return this.submitted && !this.selectedWarehouse;
  }

  get isReasonInvalid(): boolean {
    return this.submitted && !this.reason;
  }

  get isSupervisorInvalid(): boolean {
    return this.submitted && !this.selectedSupervisor;
  }

  get isItemsEmpty(): boolean {
    return this.submitted && this.reportItems.length === 0;
  }

  isItemInvalid(item: ReportItem): boolean {
    if (!this.submitted) return false;
    if (item.sourceSupply === 'semi_damaged') {
      const damagedQty = item.damaged || 0;
      return damagedQty <= 0 || damagedQty > (item.stockSemiDamaged ?? 0);
    }
    const totalQty = (item.semiDamaged || 0) + (item.damaged || 0);
    return totalQty <= 0 || totalQty > (item.stockGood ?? 0);
  }

  get isFormValid(): boolean {
    return (
      !!this.selectedWarehouse &&
      !!this.reason &&
      !!this.selectedSupervisor &&
      this.reportItems.length > 0 &&
      this.reportItems.every(item => {
        if (item.sourceSupply === 'semi_damaged') {
          const damagedQty = item.damaged || 0;
          return damagedQty > 0 && damagedQty <= (item.stockSemiDamaged ?? 0);
        }
        const totalQty = (item.semiDamaged || 0) + (item.damaged || 0);
        return totalQty > 0 && totalQty <= (item.stockGood ?? 0);
      })
    );
  }

  // ── Lifecycle ─────────────────────────────────────────────
  ngOnInit(): void {
    this.titleService.setTitle(
      `Create Discrepancy Report | ${this.brandThemeService.companyName()}`
    );
    this.loadWarehouses();
  }

  private loadWarehouses(): void {
    this.isLoadingWarehouses = true;
    const warehouses$ = this.authService.hasPermission(PermissionAction.WAREHOUSE_READ)
      ? this.warehouseApi.getAll()
      : this.warehouseApi.getMyWarehouses();

    warehouses$.subscribe({
      next: (res: Warehouse[] | { data: Warehouse[] }) => {
        const list: Warehouse[] = Array.isArray(res) ? res : (res?.data ?? []);
        this.warehouseOptions = list.map((w: Warehouse) => ({ label: w.name, value: w.id }));
        this.isLoadingWarehouses = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.isLoadingWarehouses = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load warehouses.',
        });
        this.cdr.detectChanges();
      },
    });
  }

  onWarehouseChange(): void {
    this.selectedSupervisor = '';
    this.reportItems = [];
    if (this.selectedWarehouse) {
      this.loadSupervisorsForWarehouse(this.selectedWarehouse);
    } else {
      this.supervisorOptions = [];
    }
    this.cdr.detectChanges();
  }

  private loadSupervisorsForWarehouse(warehouseId: string): void {
    this.isLoadingSupervisors = true;
    this.supervisorOptions = [];
    this.cdr.detectChanges();

    this.accountsApi
      .getAccounts({
        role: ['warehouse-supervisor'],
        warehouses: [warehouseId],
        pageSize: 100,
        page: 1,
        scope: undefined,
        specificWarehouseOnly: false,
        search: undefined,
        status: undefined,
      })
      .subscribe({
        next: res => {
          const usersList = res.data ?? [];
          this.supervisorOptions = usersList.map(u => ({
            label: u.name || `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email,
            value: u.id!,
          }));

          this.isLoadingSupervisors = false;
          this.cdr.detectChanges();
        },
        error: () => {
          this.isLoadingSupervisors = false;
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to load supervisors for the selected warehouse.',
          });
          this.cdr.detectChanges();
        },
      });
  }

  // ── Item Selection ────────────────────────────────────────
  onChooseItem(): void {
    if (!this.selectedWarehouse) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warehouse Required',
        detail: 'Please select a warehouse first.',
      });
      return;
    }
    this.showItemsModal = true;
  }

  onItemsSelected(selected: SelectedItem[]): void {
    selected.forEach(item => {
      const isDuplicate = this.reportItems.some(
        existing => existing.variationId === item.variationId
      );
      if (!isDuplicate) {
        this.reportItems.push({
          id: String(this.nextItemId++),
          variationId: item.variationId,
          productName: item.productName,
          variant: item.variant,
          sku: item.sku,
          unit: item.unit,
          stockGood: item.stockGood ?? 0,
          stockSemiDamaged: item.stockSemiDamaged ?? 0,
          semiDamaged: 0,
          damaged: 0,
          sourceSupply: 'good',
        });
      }
    });
    this.cdr.detectChanges();
  }

  removeItem(id: string): void {
    this.reportItems = this.reportItems.filter(i => i.id !== id);
  }

  removeAllItems(): void {
    this.reportItems = [];
  }

  // ── File Attachments (Sequential uploading) ────────────────
  private getFileType(filename: string): 'image' | 'video' | 'pdf' | 'other' {
    const ext = filename.split('.').pop()?.toLowerCase() || '';
    if (['jpg', 'jpeg', 'png', 'webp'].includes(ext)) return 'image';
    if (['mp4', 'webm', 'ogg', 'mov'].includes(ext)) return 'video';
    if (ext === 'pdf') return 'pdf';
    return 'other';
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

    if (this.attachments.length + validImageFiles.length > 8) {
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
      const fileType = this.getFileType(file.name);

      const att: {
        id: string;
        name: string;
        size: string;
        uploading: boolean;
        url?: string;
        fileType: 'image' | 'video' | 'pdf' | 'other';
      } = {
        id: '',
        name: file.name,
        size: sizeStr,
        uploading: true,
        fileType,
        url: '',
      };

      this.attachments.push(att);
      this.cdr.detectChanges();

      this.api.uploadAttachment(file).subscribe({
        next: res => {
          att.uploading = false;
          att.id = res.fileId;
          att.url = res.url;
          this.attachmentIds.push(res.fileId);
          this.cdr.detectChanges();
        },
        error: err => {
          att.uploading = false;
          this.attachments = this.attachments.filter(a => a !== att);
          this.messageService.add({
            severity: 'error',
            summary: 'Upload Failed',
            detail: `Failed to upload "${file.name}": ${err.error?.message || err.message}`,
          });
          this.cdr.detectChanges();
        },
      });
    });

    // Reset input
    input.value = '';
  }

  removeAttachment(idx: number): void {
    const att = this.attachments[idx];
    if (att.id) {
      this.attachmentIds = this.attachmentIds.filter(id => id !== att.id);
    }
    this.attachments.splice(idx, 1);
  }

  previewAttachment(att: AttachmentEntry): void {
    if (att.uploading || !att.url) return;
    this.previewUrl = getImageUrl(att.url);
    this.safePreviewUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.previewUrl);
    this.previewType = att.fileType || 'other';
    this.previewTitle = att.name;
    this.showPreviewModal = true;
    this.cdr.detectChanges();
  }

  // ── Form submission ───────────────────────────────────────
  onSubmit(): void {
    this.submitted = true;

    if (!this.selectedWarehouse) {
      this.messageService.add({
        severity: 'error',
        summary: 'Validation Error',
        detail: 'Please select a warehouse.',
      });
      return;
    }

    if (!this.selectedSupervisor) {
      this.messageService.add({
        severity: 'error',
        summary: 'Validation Error',
        detail: 'Please select a warehouse supervisor.',
      });
      return;
    }

    if (!this.reason) {
      this.messageService.add({
        severity: 'error',
        summary: 'Validation Error',
        detail: 'Please select a discrepancy reason.',
      });
      return;
    }

    if (this.reportItems.length === 0) {
      this.messageService.add({
        severity: 'error',
        summary: 'Validation Error',
        detail: 'Please add at least one affected item.',
      });
      return;
    }

    const invalidItem = this.reportItems.find(item => {
      if (item.sourceSupply === 'semi_damaged') {
        return (item.damaged || 0) <= 0;
      }
      return (item.semiDamaged || 0) + (item.damaged || 0) <= 0;
    });

    if (invalidItem) {
      this.messageService.add({
        severity: 'error',
        summary: 'Invalid Quantities',
        detail: `Item "${invalidItem.productName}" has 0 reported quantities. Every listed item must have at least 1 reported quantity greater than 0, or be removed.`,
      });
      return;
    }

    const stockExceededItem = this.reportItems.find(item => {
      if (item.sourceSupply === 'semi_damaged') {
        return (item.damaged || 0) > (item.stockSemiDamaged ?? 0);
      }
      return (item.semiDamaged || 0) + (item.damaged || 0) > (item.stockGood ?? 0);
    });

    if (stockExceededItem) {
      const isSemi = stockExceededItem.sourceSupply === 'semi_damaged';
      const available = isSemi ? (stockExceededItem.stockSemiDamaged ?? 0) : (stockExceededItem.stockGood ?? 0);
      const requested = isSemi
        ? stockExceededItem.damaged || 0
        : (stockExceededItem.semiDamaged || 0) + (stockExceededItem.damaged || 0);
      const supplyName = isSemi ? 'semi-damaged' : 'good';

      this.messageService.add({
        severity: 'error',
        summary: 'Insufficient Stock',
        detail: `Item "${stockExceededItem.productName}" reported ${requested} units from ${supplyName} stock, but only ${available} units are available in this warehouse.`,
      });
      return;
    }

    if (!this.isFormValid) return;

    this.confirmationService.confirm({
      message:
        'Are you sure you want to submit this discrepancy report? All records will be stored for audit and review.',
      header: 'Confirm Submission',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Submit',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-primary',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.isSubmitting = true;
        this.cdr.detectChanges();

        const payload: CreateDiscrepancyReportRequest = {
          warehouseId: this.selectedWarehouse,
          reason: this.reason as DiscrepancyReportReason,
          description: this.description.trim() || null,
          warehouseSupervisorId: this.selectedSupervisor,
          pallet: this.pallet !== null ? Number(this.pallet) : null,
          items: this.reportItems.map(item => ({
            variationId: item.variationId,
            semiDamaged: item.semiDamaged,
            damaged: item.damaged,
            sourceSupply: item.sourceSupply,
            status: 1,
          })),
          attachmentIds: this.attachmentIds.length > 0 ? this.attachmentIds : undefined,
        };

        this.api.create(payload).subscribe({
          next: () => {
            this.isSubmitting = false;
            this.cdr.detectChanges();
            this.router.navigate(['/discrepancies'], { queryParams: { toast: 'created' } });
          },
          error: err => {
            this.isSubmitting = false;
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err.error?.message || 'Failed to submit discrepancy report.',
            });
            this.cdr.detectChanges();
          },
        });
      },
    });
  }

  onCancel(): void {
    this.confirmationService.confirm({
      message: 'Are you sure you want to leave? All entered information will be discarded.',
      header: 'Leave Page',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Discard',
      rejectLabel: 'Stay',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => this.router.navigate(['/discrepancies']),
    });
  }

  // ── Labels ────────────────────────────────────────────────
  private getReasonLabel(val: DiscrepancyReportReason): string {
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
}
