import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { ConfirmationService, MessageService } from 'primeng/api';

import { CustomerOrdersApiService } from '../../../services/customer-orders-api';
import { QuotationsApiService } from '../../../services/quotations-api';
import { RefundsApiService } from '../../../../requests/services/refunds-api.service';
import {
  CustomerOrder,
  CustomerOrderItem,
  CustomerOrderStatus,
  PermissionAction,
} from '@pentacore/models';
import { AuthService } from '../../../../../core/services/auth-service';
import { MessageModule } from 'primeng/message';
import { DialogModule } from 'primeng/dialog';
import { FileUploadModule, FileSelectEvent } from 'primeng/fileupload';
import { FormsModule } from '@angular/forms';
import { CheckboxModule } from 'primeng/checkbox';
import { InputNumberModule } from 'primeng/inputnumber';
import { RadioButtonModule } from 'primeng/radiobutton';
import { TextareaModule } from 'primeng/textarea';
import { InputTextModule } from 'primeng/inputtext';

interface QuotationDetail extends CustomerOrder {
  id: string;
  subtotal?: string;
  discountTotal?: string;
  shippingAmount?: string;
  isDirectCheckout?: boolean;
  paymentApprovals?:
    | { status: string; createdAt: string; metadata?: Record<string, unknown> }[]
    | null;
}

interface QuotationItemDetail extends CustomerOrderItem {
  unitPrice: string;
  subtotal: string;
  discountTotal?: string;
  totalAmount: string;
}

interface MappedOrderItem {
  id: number;
  qty: number;
  unit: string;
  description: string;
  unitPrice: number;
  discountPrice: number;
  total: number;
}

@Component({
  selector: 'app-quotation-details-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    TableModule,
    ConfirmDialogModule,
    ToastModule,
    MessageModule,
    DialogModule,
    FileUploadModule,
    CheckboxModule,
    InputNumberModule,
    RadioButtonModule,
    TextareaModule,
    InputTextModule,
  ],
  providers: [MessageService],
  templateUrl: './quotation-details-page.html',
  styleUrl: './quotation-details-page.scss',
})
export class QuotationDetailsPage implements OnInit {
  private titleService = inject(Title);
  private customerOrdersApi = inject(CustomerOrdersApiService);
  private quotationsApi = inject(QuotationsApiService);
  private refundsApi = inject(RefundsApiService);

  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private cdr = inject(ChangeDetectorRef);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;

  status = 'For Payment Review';
  orderId: string | null = null;
  order: QuotationDetail | null = null;
  loading = false;
  isPaymentUnderReview = false;

  submitPaymentProofVisible = false;
  submittingProof = false;
  selectedFile: File | null = null;

  submitRefundVisible = false;
  submittingRefund = false;
  refundReason = '';
  refundNotes = '';
  refundMethod: 'wallet' | 'xendit' | 'manual' = 'manual';
  refundItems: {
    orderItemId: number;
    variationName: string;
    productName: string;
    availableQty: number;
    refundQty: number;
    unitPrice: number;
    selected: boolean;
  }[] = [];

  readonly CustomerOrderStatus = CustomerOrderStatus;
  Number = Number;

  items: MappedOrderItem[] = [];
  downloadingPdf = false;
  downloadingInvoicePdf = false;

  get canInitiateRefund(): boolean {
    if (!this.order) return false;
    const s = this.order.status as CustomerOrderStatus;

    if (!this.authService.hasPermission(PermissionAction.RETURN_POLICY_MANAGE)) return false;

    if (
      [
        CustomerOrderStatus.CANCELLED,
        CustomerOrderStatus.CANCEL_REQUESTED,
        CustomerOrderStatus.RETURNED,
        CustomerOrderStatus.FOR_RETURN,
      ].includes(s)
    ) {
      return false;
    }

    const isPreReceipt = ![
      CustomerOrderStatus.DELIVERED,
      CustomerOrderStatus.COMPLETED,
      CustomerOrderStatus.PARTIALLY_RETURNED,
    ].includes(s);
    if (isPreReceipt) {
      return !!this.order.isPaymentApproved;
    }

    return (
      s === CustomerOrderStatus.DELIVERED ||
      s === CustomerOrderStatus.COMPLETED ||
      s === CustomerOrderStatus.PARTIALLY_RETURNED
    );
  }

  getStatusClass(status: string): string {
    switch (status) {
      case CustomerOrderStatus.PENDING:
      case CustomerOrderStatus.PENDING_PAYMENT:
      case 'For Payment Review':
      case 'Payment Under Review':
        return 'badge-warn';
      case CustomerOrderStatus.DELIVERED:
      case CustomerOrderStatus.COMPLETED:
      case CustomerOrderStatus.FOR_PICKUP:
      case CustomerOrderStatus.FOR_DELIVERY:
      case 'Payment Confirmed':
        return 'badge-success';
      case CustomerOrderStatus.CANCELLED:
      case 'Cancelled':
        return 'badge-danger';
      default:
        return 'badge-info';
    }
  }

  ngOnInit() {
    this.titleService.setTitle('Quotation Details | Pentacore');
    this.orderId = this.route.snapshot.paramMap.get('order-id');

    if (this.orderId) {
      this.fetchQuotation();
    } else {
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: 'Quotation ID not found.',
      });
    }
  }

  fetchQuotation() {
    if (!this.orderId) return;

    this.loading = true;
    this.customerOrdersApi.get(this.orderId).subscribe({
      next: res => {
        try {
          const orderData = (res as Record<string, unknown>)['data'] ?? res;

          if (!orderData || typeof orderData !== 'object') {
            this.loading = false;
            return;
          }

          this.order = orderData as unknown as QuotationDetail;

          this.isPaymentUnderReview = false;
          if (this.order.paymentApprovals && this.order.paymentApprovals.length > 0) {
            const latestApproval = this.order.paymentApprovals[0];
            if (latestApproval.status === 'pending') {
              this.isPaymentUnderReview = true;
            }
          }

          this.status = this.isPaymentUnderReview
            ? 'Payment Under Review'
            : this.order.status || 'PENDING';

          const orderItems = (this.order.items || []) as unknown as QuotationItemDetail[];

          this.items = orderItems.map(item => ({
            id: Number(item.id),
            qty: item.quantity,
            unit: item.variation?.product?.measurement || 'pcs',
            description: item.variation?.product?.name || 'N/A',
            unitPrice: Number(item.unitPrice || 0),
            discountPrice: Number(item.discountTotal || 0),
            total: Number(item.totalAmount || 0),
          }));

          this.loading = false;
          this.cdr.detectChanges();
        } catch (e) {
          console.error('Failed to process order details', e);
          this.loading = false;
        }
      },
      error: err => {
        console.error('Failed to fetch quotation details', err);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to fetch quotation details.',
        });
        this.loading = false;
      },
    });
  }

  downloadPdf(): void {
    if (!this.orderId) return;

    this.downloadingPdf = true;
    this.quotationsApi.downloadPdf(this.orderId).subscribe({
      next: blob => {
        const trackingId = this.order?.trackingId || this.orderId || 'quotation';
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `${trackingId}.pdf`;
        anchor.setAttribute('aria-hidden', 'true');
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        URL.revokeObjectURL(url);
        this.downloadingPdf = false;
        this.cdr.markForCheck();
      },
      error: err => {
        console.error('Failed to download quotation PDF', err);
        this.messageService.add({
          severity: 'error',
          summary: 'Download Failed',
          detail: 'Could not download the quotation PDF. Please try again.',
        });
        this.downloadingPdf = false;
        this.cdr.markForCheck();
      },
    });
  }

  downloadInvoicePdf(): void {
    if (!this.orderId) return;

    this.downloadingInvoicePdf = true;
    this.quotationsApi.downloadSalesInvoicePdf(this.orderId).subscribe({
      next: blob => {
        const trackingId = this.order?.trackingId || this.orderId || 'invoice';
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `${trackingId}-invoice.pdf`;
        anchor.setAttribute('aria-hidden', 'true');
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        URL.revokeObjectURL(url);
        this.downloadingInvoicePdf = false;
        this.cdr.markForCheck();
      },
      error: err => {
        console.error('Failed to download sales invoice PDF', err);
        this.messageService.add({
          severity: 'error',
          summary: 'Download Failed',
          detail: 'Could not download the sales invoice PDF. Please try again.',
        });
        this.downloadingInvoicePdf = false;
        this.cdr.markForCheck();
      },
    });
  }

  cancelOrder(): void {
    this.confirmationService.confirm({
      message: 'Are you sure you want to cancel this order? This action cannot be undone.',
      header: 'Cancel Order',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, cancel order',
      rejectLabel: 'No, keep it',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        if (!this.orderId) return;
        this.loading = true;
        this.customerOrdersApi
          .update(this.orderId, { status: CustomerOrderStatus.CANCELLED })
          .subscribe({
            next: () => {
              this.messageService.add({
                severity: 'success',
                summary: 'Order Cancelled',
                detail: 'The order has been successfully cancelled.',
                life: 4000,
              });
              this.fetchQuotation();
            },
            error: err => {
              console.error('Failed to cancel order', err);
              this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: 'Failed to cancel order.',
              });
              this.loading = false;
              this.cdr.markForCheck();
            },
          });
      },
    });
  }

  showSubmitPaymentProof() {
    this.selectedFile = null;
    this.submitPaymentProofVisible = true;
  }

  onFileSelected(event: FileSelectEvent) {
    if (event.files && event.files.length > 0) {
      this.selectedFile = event.files[0];
    }
  }

  submitPaymentProof() {
    if (!this.orderId || !this.selectedFile) return;

    this.submittingProof = true;
    this.quotationsApi.confirm(this.orderId, this.selectedFile).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Payment proof submitted successfully. Pending approval.',
        });
        this.submittingProof = false;
        this.submitPaymentProofVisible = false;
        this.fetchQuotation();
      },
      error: err => {
        console.error('Failed to submit payment proof', err);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to submit payment proof.',
        });
        this.submittingProof = false;
      },
    });
  }

  showInitiateRefundDialog() {
    if (!this.order) return;
    this.refundReason = '';
    this.refundNotes = '';
    this.refundMethod = 'manual';

    const orderItems = (this.order.items || []) as unknown as QuotationItemDetail[];
    this.refundItems = orderItems.map(item => ({
      orderItemId: Number(item.id),
      variationName: item.variation?.name || 'Default',
      productName: item.variation?.product?.name || 'N/A',
      availableQty: item.quantity,
      refundQty: item.quantity,
      unitPrice: Number(item.unitPrice || 0),
      selected: true,
    }));

    this.submitRefundVisible = true;
  }

  submitRefundRequest() {
    if (!this.orderId || !this.order) return;

    const selectedItems = this.refundItems.filter(i => i.selected && i.refundQty > 0);
    if (selectedItems.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: 'Please select at least one item to refund with quantity greater than zero.',
      });
      return;
    }

    for (const item of selectedItems) {
      if (item.refundQty > item.availableQty) {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: `Refund quantity for ${item.productName} exceeds available quantity of ${item.availableQty}.`,
        });
        return;
      }
    }

    const totalItemsCount = this.order.items?.reduce((sum, item) => sum + item.quantity, 0) || 0;
    const refundedItemsCount = selectedItems.reduce((sum, item) => sum + item.refundQty, 0);

    const refundType = refundedItemsCount === totalItemsCount ? 'full' : 'partial';

    const payload = {
      orderId: this.orderId,
      refundType,
      reason: this.refundReason,
      refundMethod: this.refundMethod,
      notes: this.refundNotes || undefined,
      items: selectedItems.map(i => ({
        orderItemId: i.orderItemId,
        quantity: i.refundQty,
      })),
    };

    this.submittingRefund = true;
    this.refundsApi.create(payload).subscribe({
      next: res => {
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Refund request created successfully.',
        });
        this.submittingRefund = false;
        this.submitRefundVisible = false;
        const createdId = res.data.id;
        this.router.navigate(['requests/refunds', createdId]);
      },
      error: err => {
        console.error('Failed to create refund request', err);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err.error?.message || 'Failed to create refund request.',
        });
        this.submittingRefund = false;
      },
    });
  }

  onBack() {
    this.confirmationService.confirm({
      message: 'Are you sure you want to go back?',
      header: 'Leave this page?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, go back',
      rejectLabel: 'Stay',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => this.router.navigate(['orders']),
    });
  }
}
