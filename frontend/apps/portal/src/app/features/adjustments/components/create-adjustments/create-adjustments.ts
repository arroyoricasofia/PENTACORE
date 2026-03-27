import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject } from '@angular/core';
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
import { ConfirmationService, MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';

import { SupplyType, ProductStatus, Warehouse, User, Product, Variation } from '@pentacore/models';
import { AdjustmentCreateRequest } from '@pentacore/validators';

import { AdjustmentApiService } from '../../services/adjustment-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { AccountsApiService } from '../../../accounts/services/accounts-api';
import { ProductApiService } from '../../../products/services/product-api';

interface ProductOptionValue {
  variationId: number;
  productName: string;
  variant: string;
  sku: string;
}

interface AdjustmentItem {
  id: string;
  variationId: number;
  productName: string;
  variant: string;
  sku: string;
  stockType: SupplyType;
  adjustment: number;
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
    ToastModule,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './create-adjustments.html',
  styleUrl: './create-adjustments.scss',
})
export class CreateAdjustments implements OnInit {
  private titleService = inject(Title);

  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

  private adjustmentApi = inject(AdjustmentApiService);
  private warehouseApi = inject(WarehouseApiService);
  private accountsApi = inject(AccountsApiService);
  private productApi = inject(ProductApiService);

  showAttachmentsModal = false;
  isSubmitting = false;
  isLoadingWarehouses = false;
  isLoadingSupervisors = false;
  isLoadingProducts = false;

  selectedWarehouse = '';
  warehouseSupervisor = '';
  reasonForTransfer = '';

  warehouseOptions: { label: string; value: string }[] = [];
  warehouseSupervisorOptions: { label: string; value: string }[] = [];
  productOptions: { label: string; value: ProductOptionValue }[] = [];

  stockTypeOptions = Object.values(SupplyType).map(value => ({
    label: this.getSupplyLabel(value),
    value,
  }));

  submitted = false;

  get isWarehouseInvalid(): boolean {
    return this.submitted && !this.selectedWarehouse;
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
      !!this.warehouseSupervisor &&
      !!this.reasonForTransfer.trim() &&
      this.adjustmentItems.length > 0
    );
  }

  selectedProductToAdd: ProductOptionValue | null = null;

  adjustmentItems: AdjustmentItem[] = [];

  ngOnInit(): void {
    this.titleService.setTitle('Create Adjustment | Pentacore');
    this.isLoadingWarehouses = true;
    this.warehouseApi.getAll().subscribe({
      next: (warehouses: Warehouse[]) => {
        this.warehouseOptions = warehouses.map(w => ({ label: w.name, value: w.id }));
        this.isLoadingWarehouses = false;
      },
      error: () => {
        this.isLoadingWarehouses = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to fetch warehouses.' });
      }
    });

    this.isLoadingSupervisors = true;
    this.accountsApi.getAll().subscribe({
      next: (users: User[]) => {
        this.warehouseSupervisorOptions = users.map(u => ({
          label: u.name || `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() || u.email,
          value: u.id,
        }));
        this.isLoadingSupervisors = false;
      },
      error: () => {
        this.isLoadingSupervisors = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to fetch supervisors.' });
      }
    });

    this.isLoadingProducts = true;
    this.productApi.getAll({ status: [ProductStatus.AVAILABLE], page_size: 100 }).subscribe({
      next: (res) => {
        const options: { label: string; value: ProductOptionValue }[] = [];
        res.products.forEach((p: Product) => {
          if (p.variations) {
            p.variations.forEach((v: Variation) => {
              options.push({
                label: `${p.name} - ${v.name ?? v.sku}`,
                value: {
                  variationId: v.id,
                  productName: p.name,
                  variant: v.name ?? '',
                  sku: v.sku || 'N/A',
                }
              });
            });
          }
        });
        this.productOptions = options;
        this.isLoadingProducts = false;
      },
      error: () => {
        this.isLoadingProducts = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to fetch products.' });
      }
    });
  }

  /**
   * BACKEND LIMITATION: The `AdjustmentCreateRequestSchema` validator does not
   * include an `attachments` field, and no attachment upload endpoint exists in
   * `routes.ts` or `AdjustmentsController`. Attachments are currently displayed
   * in the UI only and are NOT persisted to the backend. This section should be
   * wired to a backend upload endpoint once one is implemented.
   *
   * BACKEND LIMITATION: The `Adjustment` DTO does not expose an `updatedAmount`
   * or post-submission stock movement field. The stock adjustment is applied on
   * approval (not creation) inside `AdjustmentsService.approveAdjustment()`.
   * There is no value to display until the request is approved.
   */
  attachments: Attachment[] = [];

  private nextItemId = 1;
  private nextAttachmentId = 1;

  // ── Attachment modal ───────────────────────────────────────

  onAttachmentsAdded(newAttachments: AddedAttachment[]): void {
    newAttachments.forEach(a => {
      this.attachments.push({ ...a, id: String(this.nextAttachmentId++) });
    });
  }

  // ── Adjustment item actions ────────────────────────────────

  removeItem(id: string): void {
    this.adjustmentItems = this.adjustmentItems.filter(i => i.id !== id);
  }

  removeAllItems(): void {
    this.adjustmentItems = [];
  }

  onProductSelected(value: ProductOptionValue | null): void {
    if (!value) return;

    this.adjustmentItems.push({
      id: String(this.nextItemId++),
      variationId: value.variationId,
      productName: value.productName,
      variant: value.variant,
      sku: value.sku,
      stockType: SupplyType.GOOD,
      adjustment: 0,
    });

    setTimeout(() => {
      this.selectedProductToAdd = null;
    });
  }

  /**
   * Maps SupplyType enum values to human-readable labels.
   * NOTE: No shared pipe or utility exists in `shared/pipes/` for this mapping,
   * and the `SupplyType` enum does not carry display-friendly labels.
   * This remains a local UI concern until a shared pipe is introduced.
   */
  getSupplyLabel(value: SupplyType): string {
    switch (value) {
      case SupplyType.GOOD: return 'Usable Supply';
      case SupplyType.SEMI_DAMAGED: return 'Semi Damaged';
      case SupplyType.DAMAGED: return 'Damaged';
      default: return value;
    }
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
    // Save draft – no backend endpoint available yet
  }

  onCreateRequest(): void {
    this.submitted = true;
    if (!this.isFormValid) return;

    this.isSubmitting = true;

    const payload: AdjustmentCreateRequest = {
      warehouseId: this.selectedWarehouse,
      warehouseSupervisorId: this.warehouseSupervisor,
      reason: this.reasonForTransfer,
      items: this.adjustmentItems.map(item => ({
        variationId: item.variationId,
        amount: item.adjustment,
        supply: item.stockType,
      })),
    };

    this.adjustmentApi.create(payload).subscribe({
      next: () => {
        this.isSubmitting = false;
        this.router.navigate(['/adjustments'], { queryParams: { toast: 'created' } });
      },
      error: (err) => {
        this.isSubmitting = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err.error?.message || 'Failed to create adjustment request.' });
      }
    });
  }
}
