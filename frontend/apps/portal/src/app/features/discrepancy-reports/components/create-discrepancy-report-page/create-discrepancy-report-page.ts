import { Title } from '@angular/platform-browser';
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
import { ConfirmationService, MessageService } from 'primeng/api';

import {
  DiscrepancyReportReason,
  Warehouse,
  User,
} from '@pentacore/models';
import { CreateDiscrepancyReportRequest } from '@pentacore/validators';

import { DiscrepancyReportsApiService } from '../../services/discrepancy-reports-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { AccountsApiService } from '../../../accounts/services/accounts-api';
import {
  SelectItemModal,
  SelectedItem,
} from '../../../../shared/components/select-item-modal/select-item-modal';

interface ReportItem {
  id: string;
  variationId: number;
  productName: string;
  variant: string;
  sku: string;
  unit: string;
  semiDamaged: number;
  damaged: number;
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
    SelectItemModal,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './create-discrepancy-report-page.html',
  styleUrl: './create-discrepancy-report-page.scss',
})
export class CreateDiscrepancyReportPage implements OnInit {
  private titleService = inject(Title);
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private api = inject(DiscrepancyReportsApiService);
  private warehouseApi = inject(WarehouseApiService);
  private accountsApi = inject(AccountsApiService);
  private cdr = inject(ChangeDetectorRef);

  // ── Form State ────────────────────────────────────────────
  selectedWarehouse = '';
  reason: DiscrepancyReportReason | '' = '';
  description = '';
  selectedSupervisor = '';
  pallet: number | null = null;
  reportItems: ReportItem[] = [];

  // Attachment pre-uploads
  attachmentIds: string[] = [];
  attachments: { id: string; name: string; size: string; uploading: boolean }[] = [];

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

  get isFormValid(): boolean {
    return (
      !!this.selectedWarehouse &&
      !!this.reason &&
      !!this.selectedSupervisor &&
      this.reportItems.length > 0 &&
      this.reportItems.every(item => item.semiDamaged > 0 || item.damaged > 0)
    );
  }

  // ── Lifecycle ─────────────────────────────────────────────
  ngOnInit(): void {
    this.titleService.setTitle('Create Discrepancy Report | Pentacore');
    this.loadWarehouses();
    this.loadSupervisors();
  }

  private loadWarehouses(): void {
    this.isLoadingWarehouses = true;
    this.warehouseApi.getAll().subscribe({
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

  private loadSupervisors(): void {
    this.isLoadingSupervisors = true;
    this.accountsApi.getNames('specific').subscribe({
      next: users => {
        this.supervisorOptions = users.map(u => ({
          label: u.name || `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email,
          value: u.id,
        }));
        this.isLoadingSupervisors = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.isLoadingSupervisors = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load supervisor options.',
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
      const isDuplicate = this.reportItems.some(existing => existing.variationId === item.variationId);
      if (!isDuplicate) {
        this.reportItems.push({
          id: String(this.nextItemId++),
          variationId: item.variationId,
          productName: item.productName,
          variant: item.variant,
          sku: item.sku,
          unit: item.unit,
          semiDamaged: 0,
          damaged: 0,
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
  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const files = Array.from(input.files);
    if (this.attachments.length + files.length > 8) {
      this.messageService.add({
        severity: 'error',
        summary: 'Limit Exceeded',
        detail: 'You can upload a maximum of 8 attachments.',
      });
      return;
    }

    files.forEach(file => {
      const sizeStr = (file.size / (1024 * 1024)).toFixed(2) + ' MB';
      const att = { id: '', name: file.name, size: sizeStr, uploading: true };
      this.attachments.push(att);
      this.cdr.detectChanges();

      this.api.uploadAttachment(file).subscribe({
        next: res => {
          att.uploading = false;
          att.id = res.fileId;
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

  // ── Form submission ───────────────────────────────────────
  onSubmit(): void {
    this.submitted = true;

    if (this.reportItems.length > 0 && this.reportItems.some(item => item.semiDamaged === 0 && item.damaged === 0)) {
      this.messageService.add({
        severity: 'error',
        summary: 'Invalid Quantities',
        detail: 'All items must have at least one damaged or semi-damaged quantity greater than 0.',
      });
      return;
    }

    if (!this.isFormValid) return;

    this.confirmationService.confirm({
      message: 'Are you sure you want to submit this discrepancy report? All records will be stored for audit and review.',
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
            status: 1,
          })),
          attachmentIds: this.attachmentIds.length > 0 ? this.attachmentIds : undefined,
        };

        this.api.create(payload).subscribe({
          next: () => {
            this.isSubmitting = false;
            this.cdr.detectChanges();
            this.router.navigate(['/discrepancy-reports'], { queryParams: { toast: 'created' } });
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
      accept: () => this.router.navigate(['/discrepancy-reports']),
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
