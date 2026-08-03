import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { MessageService, ConfirmationService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { SkeletonModule } from 'primeng/skeleton';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { PurchaseRequisitionsApiService } from '../../services/purchase-requisitions-api.service';
import { AuthService } from '../../../../core/services/auth-service';
import {
  PurchaseRequisition,
  PurchaseRequisitionStatus,
  PermissionAction,
  UserType,
} from '@pentacore/models';
import { finalize, timeout } from 'rxjs';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

interface DisplayItem {
  readonly id: number;
  readonly variationId: number;
  readonly productName: string;
  readonly variant: string;
  readonly sku: string;
  readonly unit: string;
  readonly amount: number;
  readonly confirmedAmount?: number;
}

@Component({
  selector: 'app-purchase-order-details-page',
  standalone: true,
  imports: [CommonModule, DatePipe, ButtonModule, ToastModule, SkeletonModule, ConfirmDialogModule],
  providers: [MessageService],
  templateUrl: './purchase-order-details-page.html',
  styleUrl: './purchase-order-details-page.scss',
})
export class PurchaseOrderDetailsPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);
  private apiService = inject(PurchaseRequisitionsApiService);
  protected authService = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);

  readonly PermissionAction = PermissionAction;

  readonly RequisitionStatus = PurchaseRequisitionStatus;

  requisitionId: string | null = null;
  requisition: PurchaseRequisition | null = null;
  items: DisplayItem[] = [];
  totalUnits = 0;

  isLoading = false;
  isCancelling = false;
  isDownloading = false;
  loadError: string | null = null;

  get canViewAttachment(): boolean {
    const user = this.authService.currentUser();
    if (!user) return false;

    if (user.userType === UserType.ROOT || (user.userType as string) === 'root') {
      return true;
    }

    const roleNames: string[] = [];
    if (user.accessContext?.roles) {
      roleNames.push(...user.accessContext.roles);
    }
    if (user.roles) {
      user.roles.forEach(r => {
        if (r?.roleName) roleNames.push(r.roleName);
      });
    }
    const record = user as unknown as Record<string, unknown>;
    if (typeof record['roleName'] === 'string') roleNames.push(record['roleName']);
    if (record['role'] && typeof (record['role'] as { name?: string }).name === 'string') {
      roleNames.push((record['role'] as { name: string }).name);
    }

    return roleNames.some(r => {
      const lower = r.toLowerCase();
      return lower === 'administrator' || lower === 'root administrator' || lower === 'owner' || lower === 'root';
    });
  }

  ngOnInit(): void {
    this.titleService.setTitle(`Purchase Order Details | ${this.brandThemeService.companyName()}`);
    this.requisitionId = this.route.snapshot.paramMap.get('id');

    if (this.requisitionId) {
      this.loadRequisition(this.requisitionId);
    }

    this.showRouteToast();
  }

  private showRouteToast(): void {
    const toast = this.route.snapshot.queryParamMap.get('toast');
    if (toast === 'requisition-created') {
      this.messageService.add({
        severity: 'success',
        summary: 'Requisition Created',
        detail: 'The purchase requisition was created successfully.',
        life: 4000,
      });

      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: {},
        replaceUrl: true,
      });
    }
  }

  loadRequisition(id: string): void {
    this.loadError = null;
    this.isLoading = true;
    this.cdr.detectChanges();

    this.apiService
      .getRequisition(id)
      .pipe(
        timeout(15000),
        finalize(() => {
          this.isLoading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: requisition => {
          this.requisition = requisition;
          this.mapItems();
          this.cdr.detectChanges();
        },
        error: err => {
          let detail = 'Failed to load requisition details.';
          if (err?.name === 'TimeoutError') {
            detail = 'The request timed out.';
          }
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
      this.totalUnits = 0;
      return;
    }

    const inventoryOrderItems = this.requisition.purchaseOrder?.inventoryOrder?.items || [];

    this.items = this.requisition.items.map(item => {
      const ioItem = inventoryOrderItems.find(i => i.variationId === item.variationId);
      return {
        id: item.id,
        variationId: item.variationId,
        productName: item.variation?.product?.name || 'Unknown Product',
        variant: item.variation?.name || item.variation?.sku || 'Unknown Variant',
        sku: item.variation?.sku || 'N/A',
        unit: item.variation?.product?.measurement || 'pcs',
        amount: item.amount,
        confirmedAmount: ioItem?.expectedAmount ?? ioItem?.amount ?? item.amount,
      };
    });

    this.totalUnits = this.items.reduce((sum, item) => sum + item.amount, 0);
  }

  getStatusLabel(status: string): string {
    switch (status) {
      case PurchaseRequisitionStatus.PENDING:
        return 'Pending';
      case PurchaseRequisitionStatus.COMPLETED:
        return 'Completed';
      default:
        return status;
    }
  }

  getStatusClass(status: string): string {
    switch (status) {
      case PurchaseRequisitionStatus.PENDING:
        return 'statusPending';
      case PurchaseRequisitionStatus.COMPLETED:
        return 'statusCompleted';
      default:
        return '';
    }
  }

  getSupplierName(): string {
    if (!this.requisition) return 'N/A';
    const req = this.requisition as unknown as Record<string, unknown>;
    const supplier =
      (req['supplier'] as { name?: string } | undefined) ||
      (this.requisition.purchaseOrder as unknown as Record<string, unknown> | undefined)?.[
        'supplier'
      ] as { name?: string } | undefined;
    return supplier?.name || 'N/A';
  }

  getPoTypeLabel(): string {
    if (!this.requisition) return 'Restock';
    const req = this.requisition as unknown as Record<string, unknown>;
    const rawType = ((req['poType'] || req['type'] || req['po_type']) as string | undefined)?.toUpperCase();
    if (rawType === 'BACKORDER') return 'Backorder';
    if (rawType === 'GENERAL') return 'General Purchase';
    return 'Restock';
  }

  getExpectedDeliveryDate(): string | null {
    if (!this.requisition) return null;
    const req = this.requisition as unknown as Record<string, unknown>;
    const dateVal = (req['expectedDeliveryDate'] ||
      req['expected_delivery_date'] ||
      this.requisition.purchaseOrder?.inventoryOrder?.expectedDeliveryDate) as string | undefined;
    return dateVal || null;
  }

  getConfirmedBy(): string {
    const creator = this.requisition?.purchaseOrder?.inventoryOrder?.creator;
    if (creator?.firstName || creator?.lastName) {
      return `${creator.firstName ?? ''} ${creator.lastName ?? ''}`.trim();
    }
    return 'N/A';
  }

  getDateConfirmed(): string | null {
    return this.requisition?.purchaseOrder?.inventoryOrder?.createdAt || null;
  }

  getProformaInvoiceNo(): string {
    return this.requisition?.purchaseOrder?.inventoryOrder?.name || 'N/A';
  }

  getConfirmedDeliveryDate(): string | null {
    return this.requisition?.purchaseOrder?.inventoryOrder?.expectedDeliveryDate || null;
  }

  getExpectedContainers(): number | string {
    const containers = (this.requisition?.purchaseOrder?.inventoryOrder as unknown as Record<string, unknown>)?.[
      'expectedContainers'
    ] as number | undefined | null;
    return containers !== null && containers !== undefined ? containers : 'N/A';
  }

  getExpectedPallets(): number | string {
    const pallets =
      this.requisition?.expectedPallets ??
      this.requisition?.purchaseOrder?.inventoryOrder?.expectedPallets;
    return pallets !== null && pallets !== undefined ? pallets : 'N/A';
  }

  getAttachment(): { name: string; url: string } | null {
    const order = this.requisition?.purchaseOrder?.inventoryOrder as unknown as Record<string, unknown> | undefined;
    const attachments = (order?.['attachments'] || order?.['files']) as
      | { name?: string; fileUrl?: string; url?: string; path?: string }[]
      | undefined;
    if (!attachments || attachments.length === 0) return null;
    const file = attachments[0];
    const url = file.fileUrl || file.url || (file.path ? `/uploads/${file.path}` : '');
    return {
      name: file.name || 'Proforma Invoice Attachment',
      url: url || '#',
    };
  }

  onCancelRequisition(): void {
    if (!this.requisition) return;

    this.confirmationService.confirm({
      message: 'Are you sure you want to cancel this requisition? This action cannot be undone.',
      header: 'Cancel Requisition',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Cancel Requisition',
      rejectLabel: 'Keep Requisition',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.isCancelling = true;
        this.apiService.cancelRequisition(this.requisition!.id).subscribe({
          next: () => {
            this.isCancelling = false;
            this.router.navigate(['/purchase-orders'], {
              queryParams: { toast: 'requisition-cancelled' },
            });
          },
          error: err => {
            this.isCancelling = false;
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err?.error?.message || 'Failed to cancel requisition.',
            });
          },
        });
      },
    });
  }

  navigateToConfirm(): void {
    if (this.requisitionId) {
      this.router.navigate(['/purchase-orders', this.requisitionId, 'confirm']);
    }
  }

  navigateBack(): void {
    this.router.navigate(['/purchase-orders']);
  }

  retryLoad(): void {
    if (this.requisitionId) {
      this.loadRequisition(this.requisitionId);
    }
  }

  onDownloadPdf(): void {
    if (!this.requisitionId || this.isDownloading) return;

    this.isDownloading = true;
    this.apiService
      .downloadRequisition(this.requisitionId)
      .pipe(
        timeout(30000),
        finalize(() => {
          this.isDownloading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: blob => {
          const url = window.URL.createObjectURL(blob);
          const anchor = document.createElement('a');
          anchor.href = url;
          anchor.download = `${this.requisition?.name || 'purchase-requisition'}.pdf`;
          anchor.click();
          window.URL.revokeObjectURL(url);
        },
        error: err => {
          let detail = 'Failed to download PDF.';
          if (err?.name === 'TimeoutError') {
            detail = 'The PDF generation timed out. Please try again.';
          }
          this.messageService.add({ severity: 'error', summary: 'Error', detail });
        },
      });
  }
}
