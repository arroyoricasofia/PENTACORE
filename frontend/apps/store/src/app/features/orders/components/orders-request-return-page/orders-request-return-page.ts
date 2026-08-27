import { Component, OnInit, inject, ChangeDetectorRef, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import {
  FormBuilder,
  FormGroup,
  Validators,
  ReactiveFormsModule,
  FormsModule,
} from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { CardModule } from 'primeng/card';
import { DividerModule } from 'primeng/divider';
import { ButtonModule } from 'primeng/button'; 
import { TextareaModule } from 'primeng/textarea';
import { Select } from 'primeng/select';
import { ConfirmationService, MessageService } from 'primeng/api';
import { OrdersApiService } from '../../services/orders-api.service';
import { ReturnsApiService } from '../../../returns/services/returns-api.service';
import { CustomerOrder, RefundType } from '@pentacore/models';
import { RefundRequestCreateRequest } from '@pentacore/validators';
import { getImageUrl } from '../../../../core/services/get-image-url';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import { FormatMeasurementPipe } from '../../../../shared/pipes/format-measurement.pipe';

export interface ItemSelection {
  orderItemId: number;
  selected: boolean;
  quantity: number;
  maxQuantity: number;
  unitPrice: number;
  name: string;
  variationName: string;
  imageUrl: string;
  measurement?: string | null;
  increment?: number | null;
}

@Component({
  selector: 'app-orders-request-return-page',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    CardModule,
    DividerModule,
    ButtonModule,
    TextareaModule,
    Select,
    FormatMeasurementPipe,
  ],
  templateUrl: './orders-request-return-page.html',
  styleUrl: './orders-request-return-page.scss',
})
export class OrdersRequestReturnPage implements OnInit {
  private titleService = inject(Title);
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  public router = inject(Router);
  private ordersApi = inject(OrdersApiService);
  private returnsApi = inject(ReturnsApiService);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);
  protected brandThemeService = inject(BrandThemeService);
  private cdr = inject(ChangeDetectorRef);
  private platformId = inject(PLATFORM_ID);
  protected getImageUrl = getImageUrl;

  returnForm!: FormGroup;
  order: CustomerOrder | null = null;
  itemSelections: ItemSelection[] = [];
  loading = true;
  submitting = false;
  uploadedFiles: { url: string; fileId: string; isVideo: boolean; name: string }[] = [];
  uploading = false;

  reasons = [
    { label: 'Damaged Item', value: 'damaged' },
    { label: 'Wrong Item Received', value: 'wrong' },
    { label: 'Item not as described', value: 'description' },
    { label: 'Other', value: 'other' },
  ];

  get isPreReceipt(): boolean {
    if (!this.order) return false;
    return this.order.status !== 'delivered' && this.order.status !== 'completed';
  }

  get reasonsList() {
    if (this.isPreReceipt) {
      return [
        { label: 'Change of Mind', value: 'change_of_mind' },
        { label: 'Incorrect Order Details', value: 'incorrect_details' },
        { label: 'Delivery Delay Concern', value: 'delay_concern' },
        { label: 'Other', value: 'other' },
      ];
    }
    return this.reasons;
  }

  get isSubmitDisabled(): boolean {
    if (this.returnForm.invalid || this.submitting) return true;
    if (this.selectedItemsCount === 0) return true;
    if (!this.isPreReceipt && this.uploadedFiles.length === 0) return true;
    return false;
  }

  ngOnInit(): void {
    this.titleService.setTitle(`Request Refund | ${this.brandThemeService.companyName()}`);
    this.initForm();

    this.route.paramMap.subscribe(params => {
      const orderId = params.get('order_id');
      if (orderId && isPlatformBrowser(this.platformId)) {
        this.fetchOrder(orderId);
      } else if (!orderId) {
        this.router.navigate(['/account/orders']);
      }
    });
  }

  get originalPaymentMethodTitle(): string {
    if (!this.order) return 'Original Payment Method';
    const channel = this.order.channelCode;
    const type = this.order.paymentMethodType;
    if (channel) return `Original Payment Method (${channel})`;
    if (type && type !== 'MANUAL') return `Original Payment Method (${type.replace(/_/g, ' ')})`;
    return 'Original Payment Method';
  }

  private initForm() {
    this.returnForm = this.fb.group({
      requestType: ['Full Refund', Validators.required],
      reason: [null, Validators.required],
      description: [''],
      refundMethod: ['manual', Validators.required],
    });
  }

  private fetchOrder(id: string) {
    this.loading = true;
    this.ordersApi.getOrder(id).subscribe({
      next: order => {
        this.order = order;
        if (order.paymentMethodType === 'PENTACORE_WALLET') {
          this.returnForm.patchValue({ refundMethod: 'wallet' });
        }

        this.itemSelections = (order.items || []).map(item => ({
          orderItemId: item.id,
          selected: true,
          quantity: item.quantity,
          maxQuantity: item.quantity,
          unitPrice: Number(item.unitPrice || 0),
          name: item.variation?.product?.name || 'Product',
          variationName: item.variation?.name || '',
          measurement:
            item.variation?.product?.measurement ||
            item.variation?.product?.category?.measurement ||
            null,
          increment: item.variation?.product?.increment || 1,
          imageUrl:
            getImageUrl(
              item.variation?.image?.url ||
                item.variation?.product?.thumbnail?.url ||
                item.variation?.product?.images?.[0]?.url
            ) || 'https://placehold.co/80x80?text=IMG',
        }));

        // Dynamically set title based on status
        const isPreReceipt = order.status !== 'delivered' && order.status !== 'completed';
        const pageLabel = isPreReceipt ? 'Cancel Order' : 'Request Refund';
        this.titleService.setTitle(`${pageLabel} | ${this.brandThemeService.companyName()}`);

        this.loading = false;
        this.cdr.markForCheck();
      },
      error: err => {
        console.error('Failed to fetch order', err);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load order details',
        });
        this.loading = false;
        this.cdr.markForCheck();
      },
    });
  }

  toggleItemSelection(orderItemId: number): void {
    const item = this.itemSelections.find(i => i.orderItemId === orderItemId);
    if (item) {
      item.selected = !item.selected;
      this.updateRefundType();
      this.cdr.markForCheck();
    }
  }

  toggleSelectAll(checked: boolean): void {
    this.itemSelections.forEach(i => (i.selected = checked));
    this.updateRefundType();
    this.cdr.markForCheck();
  }

  get isAllSelected(): boolean {
    return (
      this.itemSelections.length > 0 &&
      this.itemSelections.every(i => i.selected && i.quantity === i.maxQuantity)
    );
  }

  incrementQuantity(orderItemId: number): void {
    const item = this.itemSelections.find(i => i.orderItemId === orderItemId);
    if (item && item.quantity < item.maxQuantity) {
      item.quantity++;
      this.updateRefundType();
      this.cdr.markForCheck();
    }
  }

  decrementQuantity(orderItemId: number): void {
    const item = this.itemSelections.find(i => i.orderItemId === orderItemId);
    if (item && item.quantity > 1) {
      item.quantity--;
      this.updateRefundType();
      this.cdr.markForCheck();
    }
  }

  updateRefundType(): void {
    const selectedItems = this.itemSelections.filter(i => i.selected);
    const isFull =
      selectedItems.length === this.itemSelections.length &&
      selectedItems.every(i => i.quantity === i.maxQuantity);

    this.returnForm.patchValue(
      { requestType: isFull ? 'Full Refund' : 'Partial Refund' },
      { emitEvent: false }
    );
  }

  get selectedItemsCount(): number {
    return this.itemSelections.filter(i => i.selected).length;
  }

  get estimatedRefundTotal(): number {
    if (!this.order) return 0;
    const selected = this.itemSelections.filter(i => i.selected);
    if (selected.length === 0) return 0;

    const orderTotal = Number(this.order.totalAmount || 0);
    const shipping = Number(this.order.shippingAmount || 0);
    const baseRefundAmount =
      this.returnForm.get('refundMethod')?.value === 'wallet'
        ? Math.max(0, orderTotal - shipping)
        : orderTotal;

    const orderItemsTotal = this.itemSelections.reduce(
      (sum, i) => sum + i.unitPrice * i.maxQuantity,
      0
    );

    if (orderItemsTotal <= 0) return 0;

    return selected.reduce((sum, item) => {
      const itemLineTotal = item.unitPrice * item.maxQuantity;
      const proportion = itemLineTotal / orderItemsTotal;
      const itemRefund = (baseRefundAmount * proportion * item.quantity) / item.maxQuantity;
      return sum + itemRefund;
    }, 0);
  }

  get currentType(): string {
    return this.returnForm.get('requestType')?.value;
  }

  get returnPolicies(): { name: string; content: string }[] {
    if (!this.order || !this.order.items) return [];
    const policiesMap = new Map<number, { name: string; content: string }>();
    for (const item of this.order.items) {
      const product = item.variation?.product;
      const policy = product?.returnPolicy;
      if (policy && policy.id && policy.content) {
        policiesMap.set(policy.id, {
          name: policy.name,
          content: policy.content,
        });
      }
    }
    return Array.from(policiesMap.values());
  }

  get refundAmount(): number {
    if (!this.order) return 0;
    const total = Number(this.order.totalAmount || 0);
    const shipping = Number(this.order.shippingAmount || 0);
    const isWallet = this.returnForm.get('refundMethod')?.value === 'wallet';
    return isWallet ? Math.max(0, total - shipping) : total;
  }

  onFilesSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const files = input.files;
    if (!files || files.length === 0) return;

    const VIDEO_EXTS = ['mp4', 'mov', 'avi', 'mkv', 'webm'];
    const IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'webp'];

    const remainingSlots = 8 - this.uploadedFiles.length;
    if (remainingSlots <= 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Limit Reached',
        detail: 'You can upload a maximum of 8 files.',
      });
      return;
    }

    let filesToUpload = Array.from(files);
    if (filesToUpload.length > remainingSlots) {
      this.messageService.add({
        severity: 'info',
        summary: 'Limit Warning',
        detail: `Only the first ${remainingSlots} selected file(s) will be uploaded.`,
      });
      filesToUpload = filesToUpload.slice(0, remainingSlots);
    }

    this.uploading = true;
    this.cdr.markForCheck();

    let uploadedCount = 0;
    const totalFiles = filesToUpload.length;

    filesToUpload.forEach(file => {
      const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
      const isVideo = VIDEO_EXTS.includes(ext);
      const isImage = IMAGE_EXTS.includes(ext);

      if (!isVideo && !isImage) {
        this.messageService.add({
          severity: 'error',
          summary: 'Unsupported File',
          detail: `${file.name} is not a supported image or video format.`,
        });
        uploadedCount++;
        if (uploadedCount === totalFiles) { this.uploading = false; this.cdr.markForCheck(); }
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
        uploadedCount++;
        if (uploadedCount === totalFiles) { this.uploading = false; this.cdr.markForCheck(); }
        return;
      }

      this.returnsApi.uploadImage(file).subscribe({
        next: res => {
          this.uploadedFiles.push({ ...res, isVideo: res.isVideo ?? isVideo, name: file.name });
          uploadedCount++;
          if (uploadedCount === totalFiles) { this.uploading = false; }
          this.cdr.markForCheck();
        },
        error: err => {
          console.error('Failed to upload file', err);
          this.messageService.add({
            severity: 'error',
            summary: 'Upload Failed',
            detail: `Failed to upload ${file.name}.`,
          });
          uploadedCount++;
          if (uploadedCount === totalFiles) { this.uploading = false; }
          this.cdr.markForCheck();
        },
      });
    });

    input.value = '';
  }

  removeFile(index: number) {
    this.uploadedFiles.splice(index, 1);
    this.cdr.markForCheck();
  }

  submitRequest() {
    if (this.returnForm.invalid || !this.order) {
      this.returnForm.markAllAsTouched();
      this.messageService.add({
        severity: 'warn',
        summary: 'Request Incomplete',
        detail: 'Complete the required return request details before submitting.',
      });
      return;
    }

    if (!this.isPreReceipt && this.uploadedFiles.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Proof Required',
        detail: 'Please upload at least one image or video as proof before submitting a refund request.',
      });
      return;
    }

    const formValue = this.returnForm.value;
    const selected = this.itemSelections.filter(i => i.selected);
    if (selected.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'No Items Selected',
        detail: 'Please select at least one item to refund.',
      });
      return;
    }

    const items = selected.map(i => ({
      orderItemId: i.orderItemId,
      quantity: i.quantity,
    }));

    const isFullRefund =
      selected.length === this.itemSelections.length &&
      selected.every(i => i.quantity === i.maxQuantity);

    const refundMethod = formValue.refundMethod as 'wallet' | 'manual' | 'xendit';
    const notes: string | undefined = undefined;

    const payload: RefundRequestCreateRequest = {
      orderId: this.order.id,
      refundType: isFullRefund ? RefundType.FULL : RefundType.PARTIAL,
      refundMethod,
      reason: `${formValue.reason}${formValue.description ? ': ' + formValue.description : ''}`,
      items: items,
      evidenceFileIds:
        this.uploadedFiles.length > 0 ? this.uploadedFiles.map(f => f.fileId) : undefined,
      notes,
    };

    this.confirmationService.confirm({
      header: 'Submit Refund Request',
      message: 'Submit this refund request for review? You can track its status after submission.',
      icon: 'pi pi-send',
      acceptLabel: 'Submit Request',
      rejectLabel: 'Review Details',
      acceptButtonProps: {
        severity: 'primary',
      },
      rejectButtonProps: {
        severity: 'secondary',
        outlined: true,
      },
      accept: () => {
        this.submitting = true;
        this.returnsApi.createReturn(payload).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Refund request submitted successfully',
            });
            setTimeout(() => {
              void this.router.navigate(['/account/returns']);
            }, 1500);
          },
          error: err => {
            console.error('Failed to submit refund request', err);
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err.error?.message || 'Failed to submit request',
            });
            this.submitting = false;
          },
        });
      },
    });
  }

  goBack() {
    if (this.returnForm.dirty) {
      this.confirmationService.confirm({
        header: 'Discard Changes?',
        message: 'Are you sure you want to go back? Any unsaved changes will be lost.',
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: 'Discard & Go Back',
        rejectLabel: 'Keep Editing',
        acceptButtonProps: {
          severity: 'danger',
        },
        rejectButtonProps: {
          severity: 'outlined',
          outlined: true,
        },
        accept: () => {
          this.router.navigate(['/account/orders', this.order?.id, 'details']);
        },
      });
    } else {
      this.router.navigate(['/account/orders', this.order?.id, 'details']);
    }
  }
}
