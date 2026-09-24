import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit, OnDestroy, ChangeDetectorRef, signal, computed } from '@angular/core';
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
  PaymentApproval,
  PaymentApprovalHistory,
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
import { SelectModule } from 'primeng/select';
import { ImageModule } from 'primeng/image';
import { BrandThemeService } from '../../../../../core/services/brand-theme.service';
import { getImageUrl } from '../../../../../core/services/get-image-url';

export interface RefundProofMedia {
  id: string;
  fileId?: string;
  url: string;
  isVideo: boolean;
  name: string;
  uploading: boolean;
}

export interface QuotationDetail extends CustomerOrder {
  id: string;
  subtotal?: string;
  discountTotal?: string;
  shippingAmount?: string;
  isDirectCheckout?: boolean;
  paymentApprovals?: PaymentApproval[] | null;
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
    SelectModule,
    ImageModule,
  ],
  providers: [MessageService],
  templateUrl: './quotation-details-page.html',
  styleUrl: './quotation-details-page.scss',
})
export class QuotationDetailsPage implements OnInit, OnDestroy {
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
  readonly getImageUrl = getImageUrl;

  status = 'For Payment Review';
  orderId: string | null = null;
  order: QuotationDetail | null = null;
  orderSignal = signal<QuotationDetail | null>(null);
  loading = false;
  isPaymentUnderReview = false;
  isPaymentForResubmission = false;

  submitPaymentProofVisible = false;
  selectedFile = signal<File | null>(null);
  proofPreviewUrl = signal<string | null>(null);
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
  selectedReason: string | null = null;
  refundDescription = '';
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
  uploadedRefundFiles = signal<RefundProofMedia[]>([]);
  uploadingRefundFiles = computed(() => this.uploadedRefundFiles().some(f => f.uploading));

  readonly CustomerOrderStatus = CustomerOrderStatus;
  Number = Number;

  items: MappedOrderItem[] = [];
  downloadingPdf = false;

  get isPreReceipt(): boolean {
    if (!this.order) return false;
    const s = this.order.status as CustomerOrderStatus;
    return ![
      CustomerOrderStatus.DELIVERED,
      CustomerOrderStatus.COMPLETED,
      CustomerOrderStatus.PARTIALLY_RETURNED,
    ].includes(s);
  }

  get refundReasonsList(): { label: string; value: string }[] {
    if (this.isPreReceipt) {
      return [
        { label: 'Change of Mind', value: 'change_of_mind' },
        { label: 'Incorrect Order Details', value: 'incorrect_details' },
        { label: 'Delivery Delay Concern', value: 'delay_concern' },
        { label: 'Other', value: 'other' },
      ];
    }
    return [
      { label: 'Damaged Item', value: 'damaged' },
      { label: 'Wrong Item Received', value: 'wrong' },
      { label: 'Item not as described', value: 'description' },
      { label: 'Other', value: 'other' },
    ];
  }

  get agentDisplayName(): string {
    if (this.order?.agent) {
      const name = `${this.order.agent.firstName || ''} ${this.order.agent.lastName || ''}`.trim();
      return name || 'Office';
    }
    return 'Office';
  }

  get completedDate(): Date | null {
    if (!this.order) return null;

    if (this.order.statusHistory && this.order.statusHistory.length > 0) {
      const completedEntry = this.order.statusHistory.find(
        h =>
          h.status?.toLowerCase() === 'completed' ||
          h.status === CustomerOrderStatus.COMPLETED
      );
      if (completedEntry?.createdAt) {
        return new Date(completedEntry.createdAt);
      }
    }

    if (this.order.status === CustomerOrderStatus.COMPLETED) {
      if (this.order.updatedAt) return new Date(this.order.updatedAt);
      if (this.order.createdAt) return new Date(this.order.createdAt);
    }

    return null;
  }

  get isCompletedOver7Days(): boolean {
    const date = this.completedDate;
    if (!date) return false;

    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);

    return diffDays > 7;
  }

  get canInitiateRefund(): boolean {
    if (!this.order) return false;
    const s = this.order.status as CustomerOrderStatus;

    const hasPerm =
      this.authService.hasPermission(PermissionAction.REFUND_MANAGE) ||
      this.authService.hasPermission(PermissionAction.QUOTATION_MANAGE) ||
      this.authService.hasPermission(PermissionAction.ORDER_UPDATE);
    if (!hasPerm) return false;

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

    if (this.isPreReceipt) {
      return !!this.order.isPaymentApproved;
    }

    if (s === CustomerOrderStatus.COMPLETED && this.isCompletedOver7Days) {
      return false;
    }

    return (
      s === CustomerOrderStatus.DELIVERED ||
      s === CustomerOrderStatus.COMPLETED ||
      s === CustomerOrderStatus.PARTIALLY_RETURNED
    );
  }

  get isQuotation(): boolean {
    if (!this.order) return false;
    if (this.order.agentId || this.order.agent) {
      return true;
    }
    return !this.order.isDirectCheckout && this.order.paymentMethodType == null;
  }

  get latestResubmissionNote(): string | null {
    if (!this.order?.paymentApprovals || this.order.paymentApprovals.length === 0) return null;
    const latestApproval = this.order.paymentApprovals[0];
    if (latestApproval.histories && latestApproval.histories.length > 0) {
      const resubmissionHistory = latestApproval.histories.find(
        (h: PaymentApprovalHistory) => h.status?.toLowerCase() === 'for_resubmission' && h.decisionNote
      );
      if (resubmissionHistory?.decisionNote) {
        return resubmissionHistory.decisionNote;
      }
    }
    return null;
  }

  get isCustomerOrder(): boolean {
    if (!this.order) return false;
    return !this.isQuotation;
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
            const approvalStatus = latestApproval.status?.toLowerCase();
            if (approvalStatus === 'for_resubmission') {
              this.isPaymentForResubmission = true;
            } else if (approvalStatus === 'pending') {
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
    this.clearSelectedProof();
    if (this.order?.paymentApprovals && this.order.paymentApprovals.length > 0) {
      const latestApproval = this.order.paymentApprovals[0];
      if (latestApproval.destination) {
        this.selectedPaymentDestination.set(latestApproval.destination as PaymentDestination);
      } else {
        this.selectedPaymentDestination.set(null);
      }
      if (latestApproval.channel === PaymentChannel.DIRECT_BANK) {
        this.selectedChannelOption.set('DIRECT_BANK');
      } else if (latestApproval.channel === PaymentChannel.CHEQUE) {
        this.selectedChannelOption.set('CHEQUE');
      } else if (
        latestApproval.channel === PaymentChannel.INSTAPAY ||
        latestApproval.channel === PaymentChannel.PESONET ||
        (latestApproval.channel as string) === 'OTHER_BANK'
      ) {
        this.selectedChannelOption.set('OTHER_BANK');
      } else {
        this.selectedChannelOption.set(null);
      }
    } else {
      this.selectedChannelOption.set(null);
      this.selectedPaymentDestination.set(null);
    }
    this.submitPaymentProofVisible = true;
  }

  onFileSelected(event: Event | FileSelectEvent) {
    let file: File | null = null;
    if ('files' in event && event.files && event.files.length > 0) {
      file = event.files[0];
    } else if ('target' in event && event.target) {
      const input = event.target as HTMLInputElement;
      if (input.files && input.files.length > 0) {
        file = input.files[0];
      }
    }

    if (file) {
      if (this.proofPreviewUrl()) {
        URL.revokeObjectURL(this.proofPreviewUrl()!);
      }
      this.selectedFile.set(file);
      this.proofPreviewUrl.set(URL.createObjectURL(file));
      this.cdr.markForCheck();
    }
  }

  clearSelectedProof() {
    if (this.proofPreviewUrl()) {
      URL.revokeObjectURL(this.proofPreviewUrl()!);
      this.proofPreviewUrl.set(null);
    }
    this.selectedFile.set(null);
    this.cdr.markForCheck();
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

    const file = this.selectedFile();
    if (!file) {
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
        file,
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
          this.clearSelectedProof();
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
    this.selectedReason = null;
    this.refundDescription = '';
    this.refundNotes = '';
    this.refundMethod = 'manual';

    // Revoke any existing object URLs to avoid memory leaks
    this.uploadedRefundFiles().forEach(f => {
      if (f.url.startsWith('blob:')) {
        URL.revokeObjectURL(f.url);
      }
    });
    this.uploadedRefundFiles.set([]);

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

  onRefundFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const files = Array.from(input.files);
    const currentFiles = this.uploadedRefundFiles();
    const availableSlots = 8 - currentFiles.length;

    if (availableSlots <= 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Limit Reached',
        detail: 'You can upload a maximum of 8 proof files.',
      });
      input.value = '';
      return;
    }

    const filesToUpload = files.slice(0, availableSlots);
    if (files.length > availableSlots) {
      this.messageService.add({
        severity: 'warn',
        summary: 'File Limit',
        detail: `Only ${availableSlots} more file(s) can be added (maximum 8).`,
      });
    }

    const IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'webp'];
    const VIDEO_EXTS = ['mp4', 'mov', 'avi', 'mkv', 'webm'];

    filesToUpload.forEach(file => {
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      const isVideo = VIDEO_EXTS.includes(ext);
      const isImage = IMAGE_EXTS.includes(ext);

      if (!isVideo && !isImage) {
        this.messageService.add({
          severity: 'error',
          summary: 'Unsupported File',
          detail: `${file.name} is not a supported image or video format.`,
        });
        return;
      }

      const maxSize = isVideo ? 20 * 1024 * 1024 : 5 * 1024 * 1024;
      if (file.size > maxSize) {
        this.messageService.add({
          severity: 'error',
          summary: 'File Too Large',
          detail: isVideo
            ? `${file.name} exceeds the 20MB video size limit.`
            : `${file.name} exceeds the 5MB image size limit.`,
        });
        return;
      }

      const tempId = `temp-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
      const previewUrl = URL.createObjectURL(file);

      const newMedia: RefundProofMedia = {
        id: tempId,
        url: previewUrl,
        isVideo,
        name: file.name,
        uploading: true,
      };

      // Add to signal immediately so local preview appears with spinner
      this.uploadedRefundFiles.update(list => [...list, newMedia]);
      this.cdr.markForCheck();

      this.refundsApi.uploadImage(file).subscribe({
        next: res => {
          this.uploadedRefundFiles.update(list =>
            list.map(item =>
              item.id === tempId
                ? {
                    ...item,
                    fileId: res.fileId,
                    url: res.url || item.url,
                    isVideo: res.isVideo ?? item.isVideo,
                    uploading: false,
                  }
                : item
            )
          );
          this.cdr.markForCheck();
        },
        error: err => {
          console.error('Failed to upload proof file', err);
          this.messageService.add({
            severity: 'error',
            summary: 'Upload Failed',
            detail: `Failed to upload ${file.name}.`,
          });
          URL.revokeObjectURL(previewUrl);
          this.uploadedRefundFiles.update(list => list.filter(item => item.id !== tempId));
          this.cdr.markForCheck();
        },
      });
    });

    input.value = '';
  }

  removeRefundFile(index: number): void {
    const file = this.uploadedRefundFiles()[index];
    if (file && file.url.startsWith('blob:')) {
      URL.revokeObjectURL(file.url);
    }
    this.uploadedRefundFiles.update(list => list.filter((_, i) => i !== index));
    this.cdr.markForCheck();
  }

  submitRefundRequest() {
    if (!this.orderId || !this.order) return;

    if (!this.selectedReason) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Reason Required',
        detail: 'Please select a reason for the return/refund request.',
      });
      return;
    }

    if (this.uploadingRefundFiles()) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Uploading Media',
        detail: 'Please wait for all proof files to finish uploading before submitting.',
      });
      return;
    }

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
    const evidenceFileIds = this.uploadedRefundFiles()
      .map(f => f.fileId)
      .filter((id): id is string => !!id);

    const reasonObj = this.refundReasonsList.find(r => r.value === this.selectedReason);
    const reasonLabel = reasonObj ? reasonObj.label : this.selectedReason;
    const fullReason = this.refundDescription.trim()
      ? `${reasonLabel}: ${this.refundDescription.trim()}`
      : reasonLabel;

    const payload = {
      orderId: this.orderId,
      refundType,
      reason: fullReason,
      refundMethod: this.refundMethod,
      notes: this.refundNotes || undefined,
      evidenceFileIds: evidenceFileIds.length > 0 ? evidenceFileIds : undefined,
      items: selectedItems.map(i => ({
        orderItemId: i.orderItemId,
        quantity: i.refundQty,
      })),
    };

    this.submittingRefund = true;
    this.refundsApi.create(payload).subscribe({
      next: res => {
        this.submittingRefund = false;
        this.submitRefundVisible = false;

        const hasRefundReadPerm = this.authService.hasPermission(PermissionAction.REFUND_READ);
        const resData = res as { data?: { id?: number | string }; id?: number | string };
        const createdId = resData?.data?.id ?? resData?.id;

        if (hasRefundReadPerm && createdId) {
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Refund request created successfully.',
          });
          this.router.navigate(['/requests/refunds', createdId]);
        } else {
          this.messageService.add({
            severity: 'success',
            summary: 'Submitted for Review',
            detail: 'Refund request submitted successfully and is pending manager review.',
            life: 5000,
          });
          this.fetchQuotation();
        }
      },
      error: err => {
        console.error('Failed to create refund request', err);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err.error?.message || 'Failed to create refund request.',
        });
        this.submittingRefund = false;
        this.cdr.markForCheck();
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

  ngOnDestroy(): void {
    if (this.proofPreviewUrl()) {
      URL.revokeObjectURL(this.proofPreviewUrl()!);
    }
  }
}
