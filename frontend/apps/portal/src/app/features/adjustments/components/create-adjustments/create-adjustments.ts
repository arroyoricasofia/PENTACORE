import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { DatePickerModule } from 'primeng/datepicker';
import { TableModule } from 'primeng/table';

import {
  AddAttachmentsModal,
  AddedAttachment,
} from '../add-attachments-modal/add-attachments-modal';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';

interface AdjustmentItem {
  id: string;
  productName: string;
  variant: string;
  sku: string;
  stockType: string;
  adjustment: number;
  unit: string;
  currentStock: number;
  updatedAmount: number;
}

interface Attachment {
  id: string;
  name: string;
  meta: string;
  type: 'image' | 'document' | 'order';
  orderId?: string;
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
    AddAttachmentsModal,
    ConfirmDialogModule,
  ],
  providers: [ConfirmationService],
  templateUrl: './create-adjustments.html',
  styleUrl: './create-adjustments.scss',
})
export class CreateAdjustments {
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);

  showAttachmentsModal = false;

  selectedWarehouse = '';
  requestDate: Date | null = null;
  assistantAdmin = '';
  warehouseSupervisor = '';
  reasonForTransfer = '';

  warehouseOptions = [
    { label: 'Warehouse A', value: 'warehouse-a' },
    { label: 'Warehouse B', value: 'warehouse-b' },
    { label: 'Warehouse C', value: 'warehouse-c' },
  ];

  assistantAdminOptions = [
    { label: 'Asst. Admin A', value: 'asst-admin-a' },
    { label: 'Asst. Admin B', value: 'asst-admin-b' },
    { label: 'Asst. Admin C', value: 'asst-admin-c' },
  ];

  warehouseSupervisorOptions = [
    { label: 'Supervisor A', value: 'supervisor-a' },
    { label: 'Supervisor B', value: 'supervisor-b' },
    { label: 'Supervisor C', value: 'supervisor-c' },
  ];

  stockTypeOptions = [
    { label: 'Usable Supply', value: 'usable' },
    { label: 'Semi Damaged', value: 'semi-damaged' },
    { label: 'Damaged', value: 'damaged' },
  ];

  productOptions = [
    { label: 'Oak Marine Plywood - 4x8ft Oak 1/4 6mm', value: 'prod-1' },
    { label: 'Oak Marine Plywood - 4x8ft Oak 1/4 8mm', value: 'prod-2' },
    { label: 'Pine Marine Plywood - 4x8ft Pine 1/4 6mm', value: 'prod-3' },
  ];

  submitted = false;

  get isWarehouseInvalid(): boolean {
    return this.submitted && !this.selectedWarehouse;
  }

  get isRequestDateInvalid(): boolean {
    return this.submitted && !this.requestDate;
  }

  get isAssistantAdminInvalid(): boolean {
    return this.submitted && !this.assistantAdmin;
  }

  get isWarehouseSupervisorInvalid(): boolean {
    return this.submitted && !this.warehouseSupervisor;
  }

  get isReasonInvalid(): boolean {
    return this.submitted && !this.reasonForTransfer.trim();
  }

  get isItemsEmpty(): boolean {
    return this.submitted && this.adjustmentItems.length === 0;
  }

  get isFormValid(): boolean {
    return (
      !!this.selectedWarehouse &&
      !!this.requestDate &&
      !!this.assistantAdmin &&
      !!this.warehouseSupervisor &&
      !!this.reasonForTransfer.trim() &&
      this.adjustmentItems.length > 0
    );
  }

  selectedProductToAdd: string | null = null;

  adjustmentItems: AdjustmentItem[] = [
    {
      id: '1',
      productName: 'Oak Marine Plywood',
      variant: '4 x 8 ft - Oak - 1/4 6mm',
      sku: 'MP01-4X8-OAK-6MM',
      stockType: 'semi-damaged',
      adjustment: -1,
      unit: 'Pieces (pcs)',
      currentStock: 8,
      updatedAmount: 7,
    },
    {
      id: '2',
      productName: 'Oak Marine Plywood',
      variant: '4 x 8 ft - Oak - 1/4 6mm',
      sku: 'MP01-4X8-OAK-6MM',
      stockType: 'usable',
      adjustment: +1,
      unit: 'Pieces (pcs)',
      currentStock: 1500,
      updatedAmount: 1501,
    },
  ];

  // Attachments
  attachments: Attachment[] = [
    { id: '1', name: 'delacruz_payment.jpg', meta: '250 kb', type: 'image' },
    { id: '2', name: 'TO-2025-123', meta: 'Order ID:', type: 'document' },
    { id: '3', name: 'ORDER #1243', meta: 'Order ID:', type: 'order' },
    { id: '4', name: 'PO-2025-123', meta: 'Order ID:', type: 'document' },
  ];

  private nextItemId = 3;
  private nextAttachmentId = 5;

  // ── Attachment modal ───────────────────────────────────────

  onAttachmentsAdded(newAttachments: AddedAttachment[]): void {
    newAttachments.forEach(a => {
      this.attachments.push({ ...a, id: String(this.nextAttachmentId++) });
    });
  }

  // ── Adjustment item actions ────────────────────────────────

  increment(item: AdjustmentItem): void {
    item.adjustment++;
    this.recalculate(item);
  }

  decrement(item: AdjustmentItem): void {
    item.adjustment--;
    this.recalculate(item);
  }

  recalculate(item: AdjustmentItem): void {
    item.updatedAmount = item.currentStock + item.adjustment;
  }

  removeItem(id: string): void {
    this.adjustmentItems = this.adjustmentItems.filter(i => i.id !== id);
  }

  removeAllItems(): void {
    this.adjustmentItems = [];
  }

  onProductSelected(value: string): void {
    if (!value) return;
    const product = this.productOptions.find(p => p.value === value);
    if (!product) return;

    this.adjustmentItems.push({
      id: String(this.nextItemId++),
      productName: product.label.split(' - ')[0],
      variant: product.label.split(' - ')[1] ?? '',
      sku: 'MP01-4X8-OAK-6MM',
      stockType: 'usable',
      adjustment: 0,
      unit: 'Pieces (pcs)',
      currentStock: 100,
      updatedAmount: 100,
    });

    setTimeout(() => {
      this.selectedProductToAdd = null;
    });
  }

  // ── Attachment actions ─────────────────────────────────────

  removeAttachment(id: string): void {
    this.attachments = this.attachments.filter(a => a.id !== id);
  }

  getFileIcon(type: Attachment['type']): string {
    switch (type) {
      case 'image':
        return 'pi pi-image';
      case 'order':
        return 'pi pi-file-edit';
      default:
        return 'pi pi-file';
    }
  }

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
    console.log('Save draft:', this.buildPayload());
  }

  onCreateRequest(): void {
    this.submitted = true;
    if (!this.isFormValid) return;

    const newOrder = {
      id: `adj-${Date.now()}`,
      orderId: `ADJ-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      warehouse:
        this.warehouseOptions.find(w => w.value === this.selectedWarehouse)?.label ??
        this.selectedWarehouse,
      requestedBy:
        this.assistantAdminOptions.find(a => a.value === this.assistantAdmin)?.label ??
        this.assistantAdmin,
      date: this.requestDate ?? new Date(),
      status: 'forApproval' as const,
      expanded: false,
      items: this.adjustmentItems.map(item => ({
        id: item.id,
        productName: item.productName,
        variant: item.variant,
        type: item.stockType,
        adjustment: item.adjustment,
        sku: item.sku,
        quantity: item.updatedAmount,
        unit: item.unit,
      })),
    };

    this.router.navigate(['/adjustments'], {
      queryParams: { toast: 'created' },
      state: { newOrder },
    });
  }

  private buildPayload() {
    return {
      warehouse: this.selectedWarehouse,
      requestDate: this.requestDate,
      assistantAdmin: this.assistantAdmin,
      warehouseSupervisor: this.warehouseSupervisor,
      reasonForTransfer: this.reasonForTransfer,
      items: this.adjustmentItems,
      attachments: this.attachments,
    };
  }
}
