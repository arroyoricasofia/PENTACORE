import { Title, DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { DatePickerModule } from 'primeng/datepicker';
import { TableModule } from 'primeng/table';
import { InputNumberModule } from 'primeng/inputnumber';
import { DialogModule } from 'primeng/dialog';

import {
  SelectItemModal,
  SelectedItem,
} from '../../../../shared/components/select-item-modal/select-item-modal';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';

import { SupplyType, Warehouse, AdjustmentReason } from '@pentacore/models';
import { AdjustmentCreateRequest } from '@pentacore/validators';

import { AdjustmentApiService } from '../../services/adjustment-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { getImageUrl } from '../../../../core/services/get-image-url';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';
import { isImageFile } from '../../../../shared/utils/file-validation';

interface AdjustmentItem {
  id: string;
  variationId: number;
  productName: string;
  variant: string;
  sku: string;
  stockType: SupplyType;
  adjustment: number;
  previousStockType: SupplyType; // To handle reverts on duplicate
}

@Component({
  selector: 'app-create-adjustments',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    SelectModule,
    InputTextModule,
    TextareaModule,
    DatePickerModule,
    TableModule,
    InputNumberModule,
    SelectItemModal,
    ConfirmDialogModule,
    ToastModule,
    DialogModule,
  ],
  providers: [MessageService],
  templateUrl: './create-adjustments.html',
  styleUrl: './create-adjustments.scss',
})
export class CreateAdjustments implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);

  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

  private adjustmentApi = inject(AdjustmentApiService);
  private warehouseApi = inject(WarehouseApiService);
  private cdr = inject(ChangeDetectorRef);
  private sanitizer = inject(DomSanitizer);
  protected getImageUrl = getImageUrl;

  attachmentIds: string[] = [];
  attachments: {
    id: string;
    name: string;
    size: string;
    uploading: boolean;
    url?: string;
  }[] = [];

  // Preview modals
  showPreviewModal = false;
  previewUrl = '';
  safePreviewUrl: SafeResourceUrl | null = null;
  previewType: 'image' | 'video' | 'pdf' | 'other' = 'other';
  previewTitle = '';

  showItemsModal = false;
  isSubmitting = false;
  isLoadingWarehouses = false;
  isLoadingProducts = false;

  selectedWarehouse = '';
  reason: AdjustmentReason | '' = '';
  details = '';

  warehouseOptions: { label: string; value: string }[] = [];

  reasonOptions = Object.values(AdjustmentReason).map(value => ({
    label: value,
    value,
  }));

  stockTypeOptions = Object.values(SupplyType).map(value => ({
    label: this.getSupplyLabel(value),
    value,
  }));

  submitted = false;

  get isWarehouseInvalid(): boolean {
    return this.submitted && !this.selectedWarehouse;
  }

  get isReasonInvalid(): boolean {
    return this.submitted && !this.reason;
  }

  get isDetailsInvalid(): boolean {
    return this.submitted && this.reason === AdjustmentReason.OTHER && !this.details.trim();
  }

  get isItemsEmpty(): boolean {
    return this.submitted && this.adjustmentItems.length === 0;
  }

  get isFormValid(): boolean {
    return (
      !!this.selectedWarehouse &&
      !!this.reason &&
      !(this.reason === AdjustmentReason.OTHER && !this.details.trim()) &&
      this.adjustmentItems.length > 0 &&
      this.adjustmentItems.every(
        item => item.adjustment !== 0 && item.adjustment !== null && item.adjustment !== undefined
      )
    );
  }

  adjustmentItems: AdjustmentItem[] = [];

  ngOnInit(): void {
    this.titleService.setTitle(`Create Adjustment | ${this.brandThemeService.companyName()}`);
    this.isLoadingWarehouses = true;
    this.warehouseApi.getAll().subscribe({
      next: (response: Warehouse[] | { data?: Warehouse[] } | null | undefined) => {
        const warehouses = Array.isArray(response) ? response : (response?.data ?? []);
        this.warehouseOptions = warehouses.map(w => ({ label: w.name, value: w.id }));
        this.isLoadingWarehouses = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.isLoadingWarehouses = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to fetch warehouses.',
        });
        this.cdr.detectChanges();
      },
    });
  }

  private nextItemId = 1;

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

  onItemsAdded(selected: SelectedItem[]): void {
    selected.forEach(item => {
      // Default to GOOD (usable) stock; users can change it per row in the table.
      const supplyType = SupplyType.GOOD;

      const isDuplicate = this.adjustmentItems.some(
        existing => existing.variationId === item.variationId && existing.stockType === supplyType
      );

      if (!isDuplicate) {
        this.adjustmentItems.push({
          id: String(this.nextItemId++),
          variationId: item.variationId,
          productName: item.productName,
          variant: item.variant,
          sku: item.sku,
          stockType: supplyType,
          adjustment: 0,
          previousStockType: supplyType,
        });
      } else {
        this.messageService.add({
          severity: 'error',
          summary: 'Duplicate Item',
          detail: `${item.productName} (${this.getSupplyLabel(supplyType)}) is already in the list.`,
        });
      }
    });
  }

  // ── Adjustment item actions ────────────────────────────────

  removeItem(id: string): void {
    this.adjustmentItems = this.adjustmentItems.filter(i => i.id !== id);
  }

  removeAllItems(): void {
    this.adjustmentItems = [];
  }

  onStockTypeChange(item: AdjustmentItem, newType: SupplyType): void {
    const isDuplicate = this.adjustmentItems.some(
      existing =>
        existing.id !== item.id &&
        existing.variationId === item.variationId &&
        existing.stockType === newType
    );

    if (isDuplicate) {
      this.messageService.add({
        severity: 'error',
        summary: 'Duplicate Item',
        detail: `${item.productName} is already in the list with ${this.getSupplyLabel(newType)}.`,
      });

      // Revert the change
      setTimeout(() => {
        item.stockType = item.previousStockType;
      });
      return;
    }

    // Update previous value if valid
    item.previousStockType = newType;
  }

  /**
   * Maps SupplyType enum values to human-readable labels.
   * NOTE: No shared pipe or utility exists in `shared/pipes/` for this mapping,
   * and the `SupplyType` enum does not carry display-friendly labels.
   * This remains a local UI concern until a shared pipe is introduced.
   */
  getSupplyLabel(value: SupplyType): string {
    switch (value) {
      case SupplyType.GOOD:
        return 'Usable Supply';
      case SupplyType.SEMI_DAMAGED:
        return 'Semi Damaged';
      case SupplyType.DAMAGED:
        return 'Damaged';
      default:
        return value;
    }
  }

  // ── Navigation / form actions ──────────────────────────────

  // ── Navigation / form actions ──────────────────────────────

  onBack(): void {
    this.confirmationService.confirm({
      message: 'Are you sure you want to leave? Any unsaved changes will be lost.',
      header: 'Leave Page',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Leave',
      rejectLabel: 'Stay',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => this.router.navigate(['/adjustments']),
    });
  }

  onCancel(): void {
    this.confirmationService.confirm({
      message: 'Are you sure you want to leave? Any unsaved changes will be lost.',
      header: 'Leave Page',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Leave',
      rejectLabel: 'Stay',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => this.router.navigate(['/adjustments']),
    });
  }

  onSave(): void {
    // Save draft – no backend endpoint available yet
  }

  onCreateRequest(): void {
    this.submitted = true;

    if (this.adjustmentItems.length > 0 && this.adjustmentItems.some(item => !item.adjustment)) {
      this.messageService.add({
        severity: 'error',
        summary: 'Invalid Adjustment',
        detail: 'All adjustment amounts must be non-zero.',
      });
      return;
    }

    if (!this.isFormValid) return;

    this.confirmationService.confirm({
      message:
        'Are you sure you want to create this adjustment request? This action cannot be undone immediately without further review.',
      header: 'Confirm Adjustment',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Confirm',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-primary',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.isSubmitting = true;

        const payload: AdjustmentCreateRequest = {
          warehouseId: this.selectedWarehouse,
          reason: this.reason as AdjustmentReason,
          details: this.details.trim() || null,
          items: this.adjustmentItems.map(item => ({
            variationId: item.variationId,
            amount: item.adjustment,
            supply: item.stockType,
          })),
          attachmentIds: this.attachmentIds,
        };

        this.adjustmentApi.create(payload).subscribe({
          next: () => {
            this.isSubmitting = false;
            this.cdr.detectChanges();
            this.router.navigate(['/adjustments'], { queryParams: { toast: 'created' } });
          },
          error: err => {
            this.isSubmitting = false;
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err.error?.message || 'Failed to create adjustment request.',
            });
            this.cdr.detectChanges();
          },
        });
      },
    });
  }

  protected getFileType(filename: string): 'image' | 'video' | 'pdf' | 'other' {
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

      const att = {
        id: '',
        name: file.name,
        size: sizeStr,
        uploading: true,
        fileType,
        url: '',
      };

      this.attachments.push(att);
      this.cdr.detectChanges();

      this.adjustmentApi.uploadAttachment(file).subscribe({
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

    input.value = '';
  }

  removeAttachment(idx: number): void {
    const att = this.attachments[idx];
    if (att && att.id) {
      this.attachmentIds = this.attachmentIds.filter(id => id !== att.id);
    }
    this.attachments.splice(idx, 1);
    this.cdr.detectChanges();
  }

  previewAttachment(file: { name: string; url?: string }): void {
    if (!file.url) return;
    this.previewUrl = getImageUrl(file.url);
    this.safePreviewUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.previewUrl);
    this.previewType = this.getFileType(file.name);
    this.previewTitle = file.name || 'Attachment Preview';
    this.showPreviewModal = true;
    this.cdr.detectChanges();
  }
}
