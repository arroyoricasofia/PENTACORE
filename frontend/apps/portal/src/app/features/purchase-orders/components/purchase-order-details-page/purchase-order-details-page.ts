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
} from '@pentacore/models';
import { finalize, timeout } from 'rxjs';

interface DisplayItem {
  readonly id: number;
  readonly variationId: number;
  readonly productName: string;
  readonly variant: string;
  readonly sku: string;
  readonly unit: string;
  readonly amount: number;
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

  ngOnInit(): void {
    this.titleService.setTitle('Purchase Order Details | Pentacore');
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

    this.items = this.requisition.items.map(item => ({
      id: item.id,
      variationId: item.variationId,
      productName: item.variation?.product?.name || 'Unknown Product',
      variant: item.variation?.sku || 'Unknown Variant',
      sku: item.variation?.sku || 'N/A',
      unit: item.variation?.product?.measurement || 'pcs',
      amount: item.amount,
    }));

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
