import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit, ChangeDetectorRef, signal, computed } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { ConfirmationService, MessageService } from 'primeng/api';
import { finalize, timeout } from 'rxjs';

import { CustomerOrdersApiService } from '../../../services/customer-orders-api';
import { QuotationsApiService } from '../../../services/quotations-api';
import { RefundsApiService } from '../../../../requests/services/refunds-api.service';
import {
  CustomerOrder,
  CustomerOrderItem,
  CustomerOrderStatus,
  PaymentChannel,
  PaymentDestination,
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
import {BrandThemeService} from '../../../../../core/services/brand-theme.service';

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
  variation: string;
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
  protected readonly brandThemeService = inject(BrandThemeService);
  private customerOrdersApi = inject(CustomerOrdersApiService);
  private quotationsApi = inject(QuotationsApiService);
  private refundsApi = inject(RefundsApiService);

  private location = inject(Location);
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
  orderSignal = signal<QuotationDetail | null>(null);
  loading = false;
  isPaymentUnderReview = false;
  isPaymentForResubmission = false;

  submitPaymentProofVisible = false;
  selectedFile: File | null = null;
  submittingProof = false;

  selectedChannelOption = signal<'DIRECT_BANK' | 'OTHER_BANK' | 'CHEQUE' | null>(null);
  selectedPaymentDestination = signal<PaymentDestination | null>(null);

  readonly PaymentChannel = PaymentChannel;
  readonly PaymentDestination = PaymentDestination;

  orderTotal = computed(() => Number(this.orderSignal()?.totalAmount || 0));
  isOtherBankInstapay = computed(() => this.orderTotal() <= 50000);

  resolvedPaymentChannel = computed<PaymentChannel | null>(() => {
    const opt = this.selectedChannelOption();
    if (!opt) return null;
    if (opt === 'DIRECT_BANK') return PaymentChannel.DIRECT_BANK;
    if (opt === 'CHEQUE') return PaymentChannel.CHEQUE;
    if (opt === 'OTHER_BANK') {
      return this.isOtherBankInstapay() ? PaymentChannel.INSTAPAY : PaymentChannel.PESONET;
    }
    return null;
  });

  destinationLogoUrl = computed(() => {
    const dest = this.selectedPaymentDestination();
    if (dest === PaymentDestination.BPI) return '/assets/BPI.svg';
    if (dest === PaymentDestination.BDO) return '/assets/BDO.svg';
    return null;
  });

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

  get agentDisplayName(): string {
    if (this.order?.agent) {
      const name = `${this.order.agent.firstName || ''} ${this.order.agent.lastName || ''}`.trim();
      return name || 'Office';
    }
    return 'Office';
  }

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

  get isCustomerOrder(): boolean {
    if (!this.order) return false;
    return !!(
      this.order.isDirectCheckout ||
      this.order.paymentMethodType != null
    );
  }

  get isQuotation(): boolean {
    if (!this.order) return false;
    return !this.isCustomerOrder;
  }

  get canCancelOrder(): boolean {
    if (!this.order) return false;
    // Only agent-generated quotations can be cancelled
    if (!this.isQuotation) return false;

    if (
      this.status === CustomerOrderStatus.CANCELLED ||
      this.status === CustomerOrderStatus.COMPLETED ||
      this.order.isPaymentApproved
    ) {
      return false;
    }

    return this.authService.hasPermission(PermissionAction.QUOTATION_MANAGE);
  }

  ngOnInit() {
    this.titleService.setTitle(`Quotation Details | ${this.brandThemeService.companyName()}`);
    this.orderId = this.route.snapshot.paramMap.get('order-id');

    this.showRouteToast();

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

  private showRouteToast(): void {
    const toast = this.route.snapshot.queryParamMap?.get('toast');
    if (toast === 'created') {
      setTimeout(() => {
        this.messageService.add({
          severity: 'success',
          summary: 'Quotation Created',
          detail: 'The quotation has been created successfully.',
          life: 4000,
        });
        this.cdr.markForCheck();
      }, 300);

      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { toast: null },
        queryParamsHandling: 'merge',
        replaceUrl: true,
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
          this.orderSignal.set(this.order);

          this.isPaymentUnderReview = false;
          this.isPaymentForResubmission = false;
          if (this.order.paymentApprovals && this.order.paymentApprovals.length > 0) {
            const latestApproval = this.order.paymentApprovals[0];
            if (latestApproval.status === 'for_resubmission') {
              this.isPaymentForResubmission = true;
            } else if (latestApproval.status === 'pending') {
              this.isPaymentUnderReview = true;
            }
          }

          if (this.isPaymentForResubmission || this.order.status === CustomerOrderStatus.PAYMENT_RESUBMISSION) {
            this.status = 'Payment Resubmission';
          } else if (this.isPaymentUnderReview) {
            this.status = 'Payment Under Review';
          } else {
            this.status = this.order.status || 'PENDING';
          }

          const orderItems = (this.order.items || []) as unknown as QuotationItemDetail[];

          this.items = orderItems.map(item => {
            const avs = item.variation?.attributeValues;
            const variationLabel = avs && avs.length > 0
              ? avs.map((av: { value: string }) => av.value).join(' ')
              : (item.variation?.name || item.variation?.sku || '');
            return {
              id: Number(item.id),
              qty: item.quantity,
              unit: item.variation?.product?.measurement || 'pcs',
              description: item.variation?.product?.name || 'N/A',
              variation: variationLabel,
              unitPrice: Number(item.unitPrice || 0),
              discountPrice: Number(item.discountTotal || 0),
              total: Number(item.totalAmount || 0),
            };
          });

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
    this.selectedChannelOption.set(null);
    this.selectedPaymentDestination.set(null);
    this.submitPaymentProofVisible = true;
  }

  onFileSelected(event: FileSelectEvent) {
    if (event.files && event.files.length > 0) {
      this.selectedFile = event.files[0];
    }
  }

  submitPaymentProof() {
    if (!this.orderId) {
      this.messageService.add({
        severity: 'error',
        summary: 'Missing Order',
        detail: 'Quotation order ID is missing.',
      });
      return;
    }

    if (!this.selectedChannelOption() || !this.resolvedPaymentChannel()) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Payment Channel Required',
        detail: 'Please select a payment channel.',
      });
      return;
    }

    if (!this.selectedPaymentDestination()) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Destination Bank Required',
        detail: 'Please select a destination bank account.',
      });
      return;
    }

    if (!this.selectedFile) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Receipt Required',
        detail: 'Please upload a proof of payment image.',
      });
      return;
    }

    this.submittingProof = true;
    this.quotationsApi
      .confirm(
        this.orderId,
        this.selectedFile,
        this.resolvedPaymentChannel()!,
        this.selectedPaymentDestination()!
      )
      .pipe(
        timeout({
          first: 30000,
          with: () => {
            throw new Error('Request timed out. Please check your internet connection or try again.');
          },
        }),
        finalize(() => {
          this.submittingProof = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: () => {
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Payment proof submitted successfully. Pending approval.',
          });
          this.submitPaymentProofVisible = false;
          this.fetchQuotation();
        },
        error: err => {
          console.error('Failed to submit payment proof', err);
          const errorMsg =
            err.error?.message ||
            (typeof err.error === 'string' ? err.error : null) ||
            err.message ||
            'Failed to submit payment proof. Please try again.';
          this.messageService.add({
            severity: 'error',
            summary: 'Submission Failed',
            detail: errorMsg,
          });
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
      accept: () => this.location.back(),
    });
  }

  getStatusClass(status: string): string {
    const s = (status || '').toLowerCase();
    if (s.includes('resubmission') || s === 'payment_resubmission' || s === 'for_resubmission') {
      return 'badge-resubmission';
    }
    if (s.includes('review') || s.includes('pending') || s === 'pending_payment') {
      return 'badge-warn';
    }
    if (s === 'completed' || s === 'delivered' || s === 'approved') {
      return 'badge-success';
    }
    if (s === 'cancelled' || s === 'rejected' || s === 'failed_transit') {
      return 'badge-danger';
    }
    return 'badge-warn';
  }

  getStatusLabel(status: string): string {
    if (status === 'Payment Resubmission' || status === CustomerOrderStatus.PAYMENT_RESUBMISSION) {
      return 'Payment Resubmission';
    }
    if (status === 'Payment Under Review') {
      return 'Payment Under Review';
    }
    return (status || '').replace(/_/g, ' ');
  }
}
