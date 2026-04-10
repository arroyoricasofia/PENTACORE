import { Title } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DatePickerModule } from 'primeng/datepicker';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SkeletonModule } from 'primeng/skeleton';
import { ToastModule } from 'primeng/toast';

import { PurchaseRequisitionsApiService } from '../../services/purchase-requisitions-api.service';
import { PurchaseOrderApiService } from '../../../receiving/services/purchase-order-api';
import { InventoryApiService } from '../../../inventory/services/inventory-api';

import type { PurchaseRequisition } from '@pentacore/models';
import { PurchaseRequisitionStatus, SupplyType } from '@pentacore/models';
import type { PurchaseOrderCreateRequest } from '@pentacore/validators';
import { finalize, forkJoin, map, of, timeout } from 'rxjs';
import { catchError } from 'rxjs/operators';

interface StockBreakdown {
  good: number;
  semiDamaged: number;
  damaged: number;
  reserved: number;
}

interface ConfirmItem {
  readonly variationId: number;
  readonly productName: string;
  readonly variant: string;
  readonly sku: string;
  readonly requestedAmount: number;
  amount: number;
  readonly unit: string;
  destinationStock: StockBreakdown;
}

@Component({
  selector: 'app-purchase-order-confirm-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    ConfirmDialogModule,
    DatePickerModule,
    InputNumberModule,
    InputTextModule,
    SkeletonModule,
    ToastModule,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './purchase-order-confirm-page.html',
  styleUrl: './purchase-order-confirm-page.scss',
})
export class PurchaseOrderConfirmPage implements OnInit {
  private titleService = inject(Title);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private cdr = inject(ChangeDetectorRef);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

  private prApi = inject(PurchaseRequisitionsApiService);
  private poApi = inject(PurchaseOrderApiService);
  private inventoryApi = inject(InventoryApiService);

  requisitionId: string | null = null;
  requisition: PurchaseRequisition | null = null;

  proformaInvoiceNumber = '';
  expectedArrivalDate: Date | null = null;
  items: ConfirmItem[] = [];

  isLoading = false;
  isSubmitting = false;
  submitted = false;
  loadError: string | null = null;

  ngOnInit(): void {
    this.titleService.setTitle('Convert to Purchase Order | Pentacore');
    this.requisitionId = this.route.snapshot.paramMap.get('id');
    if (this.requisitionId) {
      this.loadRequisition(this.requisitionId);
    }
  }

  // ── Data loading ───────────────────────────────────────────────

  loadRequisition(id: string): void {
    this.loadError = null;
    this.isLoading = true;
    this.cdr.detectChanges();

    this.prApi
      .getRequisition(id)
      .pipe(
        timeout(15000),
        finalize(() => {
          this.isLoading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (requisition) => {
          this.requisition = requisition;

          if (this.requisition.status !== PurchaseRequisitionStatus.PENDING) {
            this.loadError = 'This requisition has already been processed.';
            this.requisition = null;
            this.cdr.detectChanges();
            return;
          }

          this.mapItems();
          this.refreshAllStocks();
          this.cdr.detectChanges();
        },
        error: (err) => {
          const detail =
            err?.name === 'TimeoutError'
              ? 'The request timed out.'
              : 'Failed to load requisition details.';
          this.requisition = null;
          this.loadError = detail;
          this.messageService.add({ severity: 'error', summary: 'Error', detail });
          this.cdr.detectChanges();
        },
      });
  }

  private mapItems(): void {
    if (!this.requisition?.items) {
      this.items = [];
      return;
    }

    this.items = this.requisition.items.map((item) => ({
      variationId: item.variationId,
      productName: item.variation?.product?.name || 'Unknown Product',
      variant: item.variation?.sku || 'Unknown Variant',
      sku: item.variation?.sku || 'N/A',
      requestedAmount: item.amount,
      amount: item.amount,
      unit: 'Units',
      destinationStock: { good: 0, semiDamaged: 0, damaged: 0, reserved: 0 },
    }));
  }

  // ── Stock helpers ──────────────────────────────────────────────

  private emptyStock(): StockBreakdown {
    return { good: 0, semiDamaged: 0, damaged: 0, reserved: 0 };
  }

  refreshAllStocks(): void {
    if (!this.requisition?.warehouseId || this.items.length === 0) return;

    const warehouseId = this.requisition.warehouseId;
    const requests = this.items.map((item) =>
      this.inventoryApi.get(warehouseId, item.variationId).pipe(
        map((inv) => ({
          variationId: item.variationId,
          stock: {
            good: inv.good,
            semiDamaged: inv.semiDamaged,
            damaged: inv.damaged,
            reserved: inv.reserved,
          } as StockBreakdown,
        })),
        catchError(() => of({ variationId: item.variationId, stock: this.emptyStock() }))
      )
    );

    forkJoin(requests).subscribe((results) => {
      this.items = this.items.map((item) => {
        const res = results.find((r) => r.variationId === item.variationId);
        return res ? { ...item, destinationStock: res.stock } : item;
      });
      this.cdr.detectChanges();
    });
  }

  // ── Validation ─────────────────────────────────────────────────

  get isProformaInvalid(): boolean {
    return this.submitted && !this.proformaInvoiceNumber.trim();
  }

  get isDateInvalid(): boolean {
    return this.submitted && !this.expectedArrivalDate;
  }

  get isItemsEmpty(): boolean {
    return this.submitted && this.items.length === 0;
  }

  isAmountInvalid(item: ConfirmItem): boolean {
    return this.submitted && (!item.amount || item.amount <= 0);
  }

  get isFormValid(): boolean {
    return (
      !!this.proformaInvoiceNumber.trim() &&
      !!this.expectedArrivalDate &&
      this.items.length > 0 &&
      this.items.every((i) => i.amount > 0)
    );
  }

  // ── Submission ─────────────────────────────────────────────────

  onConfirm(): void {
    this.submitted = true;
    if (!this.isFormValid || !this.requisition) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Error',
        detail: 'Please complete all required fields.',
      });
      return;
    }

    this.confirmationService.confirm({
      message:
        'This will create a new Purchase Order and mark this Requisition as completed. Continue?',
      header: 'Confirm Conversion',
      icon: 'pi pi-check-circle',
      acceptLabel: 'Create Purchase Order',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-primary',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => this.submitConversion(),
    });
  }

  private submitConversion(): void {
    if (!this.requisition || !this.expectedArrivalDate) return;

    this.isSubmitting = true;

    const payload: PurchaseOrderCreateRequest = {
      name: this.proformaInvoiceNumber.trim(),
      warehouseId: this.requisition.warehouseId,
      expectedDeliveryDate: this.expectedArrivalDate,
      purchaseRequisitionId: this.requisition.id,
      items: this.items.map((i) => ({
        variationId: i.variationId,
        amount: i.amount,
        supply: SupplyType.GOOD,
      })),
    };

    this.poApi.create(payload).subscribe({
      next: () => {
        this.isSubmitting = false;
        this.router.navigate(['/purchase-orders'], {
          queryParams: { toast: 'purchase-order-created' },
        });
      },
      error: (err) => {
        this.isSubmitting = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || 'Failed to create purchase order.',
        });
      },
    });
  }

  // ── Navigation ─────────────────────────────────────────────────

  navigateBack(): void {
    if (this.requisitionId) {
      this.router.navigate(['/purchase-orders', this.requisitionId, 'details']);
    } else {
      this.router.navigate(['/purchase-orders']);
    }
  }

  retryLoad(): void {
    if (this.requisitionId) {
      this.loadRequisition(this.requisitionId);
    }
  }
}
