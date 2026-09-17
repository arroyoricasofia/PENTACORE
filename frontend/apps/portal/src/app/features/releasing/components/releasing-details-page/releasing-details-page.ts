import { Title } from '@angular/platform-browser';
import { Component, inject, OnDestroy, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { SelectModule } from 'primeng/select';
import { CheckboxModule } from 'primeng/checkbox';
import { InputNumberModule } from 'primeng/inputnumber';
import { SplitButtonModule } from 'primeng/splitbutton';
import { ConfirmationService, MenuItem, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { ImageModule } from 'primeng/image';
import { MenuModule } from 'primeng/menu';
import { MessageModule } from 'primeng/message';
import { SkeletonModule } from 'primeng/skeleton';
import { DialogModule } from 'primeng/dialog';
import { RadioButtonModule } from 'primeng/radiobutton';
import { TextareaModule } from 'primeng/textarea';
import { InputTextModule } from 'primeng/inputtext';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { getImageUrl } from '../../../../core/services/get-image-url';
import { ReleasingApiService } from '../../services/releasing-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';

import {
  CustomerOrder,
  CustomerOrderStatus,
  CustomerOrderReleaseStatus,
  ReleaseForm,
  Delivery,
  DeliveryStatus,
  User,
  Warehouse,
  WarehouseReleaseQueueDto,
  WarehouseReleaseQueueStatus,
  PermissionAction,
} from '@pentacore/models';
import { Subject, takeUntil, finalize, forkJoin, of, switchMap } from 'rxjs';
import { AuthService } from '../../../../core/services/auth-service';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';
import { isImageFile } from '../../../../shared/utils/file-validation';

interface ReleasingOrder extends CustomerOrder {
  orderType?: string;
  name?: string;
}

interface ReleasingItem {
  id: number;
  variationId: number;
  productName: string;
  variant: string;
  sku: string;
  totalUnits: number;
  releasedAlready: number;
  releaseQuantity: number | null;
  selected: boolean;
  uom: string;
}

interface UploadedMedia {
  preview: string;
  file: File;
  isVideo: boolean;
}

@Component({
  selector: 'app-releasing-details-page',
  standalone: true,
  imports: [
    CommonModule,
    DatePipe,
    FormsModule,
    ButtonModule,
    TagModule,
    SelectModule,
    CheckboxModule,
    InputNumberModule,
    SplitButtonModule,
    ConfirmDialogModule,
    ToastModule,
    ImageModule,
    MenuModule,
    MessageModule,
    SkeletonModule,
    DialogModule,
    RadioButtonModule,
    TextareaModule,
    InputTextModule,
    ProgressSpinnerModule,
  ],
  providers: [MessageService],
  templateUrl: './releasing-details-page.html',
  styleUrl: './releasing-details-page.scss',
})
export class ReleasingDetailsPage implements OnInit, OnDestroy {
  private titleService = inject(Title);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private apiService = inject(ReleasingApiService);
  private warehouseApi = inject(WarehouseApiService);
  private cdr = inject(ChangeDetectorRef);
  protected authService = inject(AuthService);
  protected readonly brandThemeService = inject(BrandThemeService);
  private destroy$ = new Subject<void>();

  readonly PermissionAction = PermissionAction;

  orderId: string | null = null;
  isReadOnly = false;
  order: CustomerOrder | null = null;
  isLoading = true;
  loading = false;
  apiError: string | null = null;
  readonly getImageUrl = getImageUrl;

  warehouseOptions: Warehouse[] = [];
  selectedWarehouseId: string | null = null;
  hasListWarehouseFilter = false;

  releasingItems: ReleasingItem[] = [];
  releaseHistory: ReleaseForm[] = [];
  receiptMenuItemsMap: Record<string, MenuItem[]> = {};
  releaseMedia: UploadedMedia[] = [];
  expandedHistoryImages = new Set<string>();
  deliveryReceiptMenuItemsMap: Record<string, MenuItem[]> = {};
  downloadingReceiptIds = new Set<string>();
  downloadingDeliveryReceiptIds = new Set<string>();

  warehouseStaff: User[] = [];
  selectedCheckerId: string | null = null;
  isReleasing = false;

  /** Cancel Transit Dialog State */
  cancelTransitVisible = false;
  selectedCancelReason = 'Customer unreachable / gate closed';
  cancelReasonNote = '';
  submittingCancelTransit = false;

  readonly customerCancelReasonOptions: string[] = [
    'Customer unreachable / gate closed',
    'Customer requested reschedule',
    'Inaccessible address / road blocked',
    'Vehicle breakdown / weather delay',
    'Delivery time window expired',
    'Other reason',
  ];

  readonly transferCancelReasonOptions: string[] = [
    'Destination warehouse dock full / bay congested',
    'Destination warehouse requested reschedule / cutoff reached',
    'Transfer vehicle breakdown / mechanical issue',
    'Severe weather / road impassable',
    'Shipment recalled to origin warehouse',
    'Other transfer reason',
  ];

  get cancelReasonOptions(): string[] {
    return this.isTransferOrder
      ? this.transferCancelReasonOptions
      : this.customerCancelReasonOptions;
  }

  get isOtherCancelReason(): boolean {
    return (
      this.selectedCancelReason === 'Other reason' ||
      this.selectedCancelReason === 'Other transfer reason'
    );
  }

  /** Confirm Delivery Dialog State */
  confirmDeliveryVisible = false;
  confirmDeliverySubmitted = false;
  deliveryReceivedBy = '';
  deliveryNotes = '';
  deliveryTargetReleaseId: string | null = null;
  deliveryTargetDeliveryId: number | null = null;
  deliveryMedia: UploadedMedia[] = [];
  isSubmittingDelivery = false;
  expandedDeliveryImages = new Set<string>();

  get isConfirmDeliveryDisabled(): boolean {
    return (
      this.isSubmittingDelivery ||
      !this.deliveryReceivedBy.trim() ||
      this.deliveryMedia.length === 0
    );
  }

  /** Re-dispatch Dialog State */
  redispatchDialogVisible = false;
  targetRedispatchDelivery: Delivery | null = null;
  targetRedispatchReleaseForm: ReleaseForm | null = null;
  redispatchCourier = '';
  redispatchPlate = '';
  redispatchNote = '';
  isSubmittingRedispatch = false;

  /** Delivery dispatch details for release form */
  courier = '';
  plateNumber = '';

  readonly DeliveryStatus = DeliveryStatus;
  readonly CustomerOrderReleaseStatus = CustomerOrderReleaseStatus;

  /** Active queue entry for this order (if any) */
  activeQueueEntry: WarehouseReleaseQueueDto | null = null;

  readonly CustomerOrderStatus = CustomerOrderStatus;

  get isInTransit(): boolean {
    return this.order?.status === CustomerOrderStatus.IN_TRANSIT;
  }

  get isReadyForRedispatch(): boolean {
    return this.order?.status === CustomerOrderStatus.FOR_DELIVERY && this.isFullyReleased;
  }

  get canManageDeliveries(): boolean {
    if (this.isReadOnly || this.isRefundOrCancelled || !this.hasListWarehouseFilter) {
      return false;
    }
    if (!this.authService.hasPermission(PermissionAction.RELEASING_MANAGE)) {
      return false;
    }
    if (!this.order?.warehouseId) {
      return true;
    }
    const filterWarehouseId = this.route.snapshot.queryParamMap.get('warehouseId');
    if (filterWarehouseId && filterWarehouseId !== this.order.warehouseId) {
      return false;
    }
    return this.authService.hasWarehouseScope(this.order.warehouseId);
  }

  targetDeliveryReleaseForm: ReleaseForm | null = null;
  targetCancelDelivery: Delivery | null = null;
  targetCancelReleaseForm: ReleaseForm | null = null;

  onMarkDelivered(releaseForm: ReleaseForm, delivery: Delivery): void {
    if (!this.order || !this.canManageDeliveries || this.isTransferOrder) return;
    this.targetDeliveryReleaseForm = releaseForm;
    this.deliveryTargetReleaseId = releaseForm.id;
    this.deliveryTargetDeliveryId = delivery.id;
    this.deliveryReceivedBy = '';
    this.deliveryNotes = '';
    this.confirmDeliverySubmitted = false;
    this.deliveryMedia.forEach(m => window.URL.revokeObjectURL(m.preview));
    this.deliveryMedia = [];
    this.confirmDeliveryVisible = true;
  }

  onDeliveryFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) return;

    const files = Array.from(input.files);
    const validExtensions = ['jpg', 'jpeg', 'png', 'webp', 'mp4', 'mov', 'avi', 'mkv', 'webm'];
    const maxImgSize = 5 * 1024 * 1024;
    const maxVidSize = 20 * 1024 * 1024;

    for (const file of files) {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      if (!validExtensions.includes(ext)) {
        this.messageService.add({
          severity: 'error',
          summary: 'Invalid File',
          detail: `File ${file.name} is not supported. Use JPG, PNG, WEBP or MP4.`,
        });
        continue;
      }

      const isVideo = file.type.startsWith('video/') || ['mp4', 'mov', 'avi', 'mkv', 'webm'].includes(ext);
      const maxSize = isVideo ? maxVidSize : maxImgSize;

      if (file.size > maxSize) {
        this.messageService.add({
          severity: 'error',
          summary: 'File Too Large',
          detail: `${file.name} exceeds the ${isVideo ? '20MB' : '5MB'} limit.`,
        });
        continue;
      }

      const preview = window.URL.createObjectURL(file);
      this.deliveryMedia.push({ file, preview, isVideo });
    }

    input.value = '';
    this.cdr.markForCheck();
  }

  removeDeliveryMedia(index: number): void {
    const item = this.deliveryMedia[index];
    if (item) {
      window.URL.revokeObjectURL(item.preview);
      this.deliveryMedia.splice(index, 1);
      this.cdr.markForCheck();
    }
  }

  confirmDeliverySubmit(): void {
    if (!this.order || !this.canManageDeliveries || this.isTransferOrder) return;

    this.confirmDeliverySubmitted = true;

    if (!this.deliveryReceivedBy.trim()) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Recipient Required',
        detail: 'Please enter the name of the person who received the delivery.',
      });
      return;
    }

    if (this.deliveryMedia.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Proof Required',
        detail: 'Please upload at least one image or video proof before confirming delivery.',
      });
      return;
    }

    this.isSubmittingDelivery = true;

    // 1. If files are attached, upload them first via FilesService endpoint (/releasing/upload)
    const uploadObservables = this.deliveryMedia.map(m =>
      this.apiService.uploadDeliveryProof(m.file)
    );

    const uploadStream$ = uploadObservables.length > 0 ? forkJoin(uploadObservables) : of([]);

    uploadStream$
      .pipe(
        switchMap(uploadedFiles => {
          const evidenceFileIds = uploadedFiles.map(f => f.fileId);
          return this.apiService.confirmDelivery(this.order!.id, {
            receivedBy: this.deliveryReceivedBy.trim() || null,
            deliveryNotes: this.deliveryNotes.trim() || null,
            releaseId: this.deliveryTargetReleaseId,
            deliveryId: this.deliveryTargetDeliveryId,
            evidenceFileIds,
          });
        }),
        finalize(() => {
          this.isSubmittingDelivery = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: () => {
          this.messageService.add({
            severity: 'success',
            summary: 'Delivery Confirmed',
            detail: `Shipment marked as Delivered with proof media.`,
          });
          this.confirmDeliveryVisible = false;
          this.confirmDeliverySubmitted = false;
          this.targetDeliveryReleaseForm = null;
          this.deliveryMedia.forEach(m => window.URL.revokeObjectURL(m.preview));
          this.deliveryMedia = [];
          if (this.orderId) this.loadOrderDetails(this.orderId);
        },
        error: (err: { error?: { message?: string } }) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Confirmation Failed',
            detail: err?.error?.message || 'Could not confirm delivery.',
          });
        },
      });
  }


  toggleDeliveryImages(key: string): void {
    if (this.expandedDeliveryImages.has(key)) {
      this.expandedDeliveryImages.delete(key);
    } else {
      this.expandedDeliveryImages.add(key);
    }
  }

  isDeliveryImagesExpanded(key: string): boolean {
    return this.expandedDeliveryImages.has(key);
  }

  getDeliveryStatusSeverity(
    status?: DeliveryStatus | string
  ): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
    switch (status) {
      case DeliveryStatus.DELIVERED:
        return 'success';
      case DeliveryStatus.IN_TRANSIT:
        return 'info';
      case DeliveryStatus.FOR_REDELIVERY:
        return 'warn';
      case DeliveryStatus.CANCELLED:
        return 'danger';
      default:
        return 'secondary';
    }
  }

  getDeliveryStatusLabel(status?: DeliveryStatus | string): string {
    switch (status) {
      case DeliveryStatus.DELIVERED:
        return 'Delivered';
      case DeliveryStatus.IN_TRANSIT:
        return 'In Transit';
      case DeliveryStatus.FOR_REDELIVERY:
        return 'For Re-delivery';
      case DeliveryStatus.CANCELLED:
        return 'Cancelled';
      default:
        return status ? String(status) : 'Pending';
    }
  }

  getDeliveryStatusStyle(status?: DeliveryStatus | string): Record<string, string> {
    switch (status) {
      case DeliveryStatus.DELIVERED:
        return {
          backgroundColor: '#dcfce7',
          color: '#15803d',
          border: '1.5px solid #86efac',
          borderRadius: '1rem',
          fontSize: '0.75rem',
          fontWeight: '600',
          padding: '0.2rem 0.65rem',
        };
      case DeliveryStatus.IN_TRANSIT:
        return {
          backgroundColor: '#e0f2fe',
          color: '#0369a1',
          border: '1.5px solid #bae6fd',
          borderRadius: '1rem',
          fontSize: '0.75rem',
          fontWeight: '600',
          padding: '0.2rem 0.65rem',
        };
      case DeliveryStatus.FOR_REDELIVERY:
        return {
          backgroundColor: '#fef3c7',
          color: '#b45309',
          border: '1.5px solid #fde68a',
          borderRadius: '1rem',
          fontSize: '0.75rem',
          fontWeight: '600',
          padding: '0.2rem 0.65rem',
        };
      case DeliveryStatus.CANCELLED:
        return {
          backgroundColor: '#fee2e2',
          color: '#b91c1c',
          border: '1.5px solid #fca5a5',
          borderRadius: '1rem',
          fontSize: '0.75rem',
          fontWeight: '600',
          padding: '0.2rem 0.65rem',
        };
      default:
        return {
          backgroundColor: '#f1f5f9',
          color: '#475569',
          border: '1.5px solid #cbd5e1',
          borderRadius: '1rem',
          fontSize: '0.75rem',
          fontWeight: '600',
          padding: '0.2rem 0.65rem',
        };
    }
  }

  onCancelTransit(delivery: Delivery, releaseForm: ReleaseForm): void {
    if (!this.canManageDeliveries) return;
    this.targetCancelDelivery = delivery;
    this.targetCancelReleaseForm = releaseForm;
    this.selectedCancelReason = this.cancelReasonOptions[0];
    this.cancelReasonNote = '';
    this.cancelTransitVisible = true;
  }

  confirmCancelTransit(): void {
    if (!this.targetCancelDelivery || !this.canManageDeliveries) return;

    const defaultOther = this.isTransferOrder ? 'Other transfer issue' : 'Other delivery issue';
    const reason = this.isOtherCancelReason
      ? (this.cancelReasonNote.trim() || defaultOther)
      : this.selectedCancelReason;
    const note = this.cancelReasonNote.trim() || null;

    this.submittingCancelTransit = true;
    this.apiService
      .cancelDeliveryTransit(this.targetCancelDelivery.id, {
        reason,
        note,
      })
      .pipe(
        finalize(() => {
          this.submittingCancelTransit = false;
          this.cancelTransitVisible = false;
          this.targetCancelDelivery = null;
          this.targetCancelReleaseForm = null;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: () => {
          this.messageService.add({
            severity: 'info',
            summary: 'Transit Cancelled',
            detail: this.isTransferOrder
              ? 'Transfer shipment transit has been cancelled and marked for re-dispatch.'
              : 'Shipment transit has been cancelled and marked for re-delivery.',
          });
          if (this.orderId) this.loadOrderDetails(this.orderId);
        },
        error: (err: { error?: { message?: string } }) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Cancellation Failed',
            detail: err?.error?.message || 'Could not cancel transit.',
          });
        },
      });
  }

  onRedispatchDelivery(delivery: Delivery, releaseForm: ReleaseForm): void {
    if (!this.canManageDeliveries) return;
    this.targetRedispatchDelivery = delivery;
    this.targetRedispatchReleaseForm = releaseForm;
    this.redispatchCourier = delivery.courier || '';
    this.redispatchPlate = delivery.plate || '';
    this.redispatchNote = '';
    this.redispatchDialogVisible = true;
  }

  confirmRedispatchSubmit(): void {
    if (!this.targetRedispatchDelivery || !this.canManageDeliveries) return;

    this.isSubmittingRedispatch = true;
    const releaseTitle =
      this.targetRedispatchReleaseForm?.releaseName ||
      `Release #${this.targetRedispatchReleaseForm?.releaseNumber || ''}`;

    this.apiService
      .redispatchDelivery(this.targetRedispatchDelivery.id, {
        courier: this.redispatchCourier.trim() || null,
        note: this.redispatchNote.trim() || null,
      })
      .pipe(
        finalize(() => {
          this.isSubmittingRedispatch = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: () => {
          this.messageService.add({
            severity: 'success',
            summary: this.isTransferOrder ? 'Transfer In Transit' : 'Shipment Out for Delivery',
            detail: `Shipment ${releaseTitle} is now In Transit.`,
          });
          this.redispatchDialogVisible = false;
          this.targetRedispatchDelivery = null;
          this.targetRedispatchReleaseForm = null;
          if (this.orderId) this.loadOrderDetails(this.orderId);
        },
        error: (err: { error?: { message?: string } }) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Re-dispatch Failed',
            detail: err?.error?.message || 'Could not re-dispatch delivery.',
          });
        },
      });
  }

  onReturnToWarehouse(delivery: Delivery): void {
    if (!this.canManageDeliveries) return;
    this.confirmationService.confirm({
      header: 'Return Items to Warehouse',
      message: `Return all items back to warehouse stock and cancel this release form? The items will be restocked and reserved for future dispatch.`,
      icon: 'pi pi-undo',
      acceptLabel: 'Return & Restock',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.apiService.returnDeliveryToWarehouse(delivery.id).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Items Returned to Warehouse',
              detail: 'Release form has been cancelled and items restocked to warehouse inventory.',
            });
            if (this.orderId) this.loadOrderDetails(this.orderId);
          },
          error: (err: { error?: { message?: string } }) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Return Failed',
              detail: err?.error?.message || 'Could not return items to warehouse.',
            });
          },
        });
      },
    });
  }

  ngOnInit(): void {
    this.titleService.setTitle(`Release Details | ${this.brandThemeService.companyName()}`);
    this.orderId = this.route.snapshot.paramMap.get('order-id');
    this.isReadOnly = this.route.snapshot.queryParamMap.get('mode') === 'view';
    this.hasListWarehouseFilter = !!this.route.snapshot.queryParamMap.get('warehouseId');

    this.loadWarehouses();
    if (this.orderId) {
      this.loadOrderDetails(this.orderId);
    }
  }

  loadWarehouses(): void {
    const warehouses$ = this.authService.hasPermission(PermissionAction.WAREHOUSE_READ)
      ? this.warehouseApi.getAll()
      : this.warehouseApi.getMyWarehouses();

    warehouses$.pipe(takeUntil(this.destroy$)).subscribe(warehouses => {
      this.warehouseOptions = warehouses;

      if (!this.hasListWarehouseFilter && warehouses.length === 1) {
        this.selectedWarehouseId = warehouses[0].id;
        this.hasListWarehouseFilter = true;
      }

      this.cdr.detectChanges();

      if (this.selectedWarehouseId) {
        this.loadWarehouseStaff(this.selectedWarehouseId);
      }
    });
  }

  loadWarehouseStaff(warehouseId: string): void {
    this.apiService
      .getEligibleCheckers(warehouseId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: staff => {
          this.warehouseStaff = staff;
          this.cdr.detectChanges();
        },
      });
  }

  getStaffRoleLabel(staff: User | null | undefined): string | null {
    if (!staff) return null;
    const staffCandidate = staff as User & {
      role?: { roleName?: string; name?: string };
      roleName?: string;
    };
    const role =
      staff.roles?.[0]?.roleName ||
      staffCandidate.role?.roleName ||
      staffCandidate.role?.name ||
      staffCandidate.roleName ||
      staff.accessContext?.roles?.[0];
    if (role) {
      return role.toLowerCase();
    }
    return null;
  }

  loadOrderDetails(id: string): void {
    if (!this.order) {
      this.isLoading = true;
    }
    this.apiError = null;
    this.loading = true;
    this.cdr.detectChanges();

    this.apiService
      .getOrderReleases(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: order => {
          if (!order) {
            this.isLoading = false;
            this.loading = false;
            this.cdr.detectChanges();
            return;
          }
          this.order = order;
          this.releaseHistory = order.releaseForms || [];
          this.buildReceiptMenuItems();
          this.selectedWarehouseId = order.warehouseId;

          if (this.selectedWarehouseId) {
            this.loadWarehouseStaff(this.selectedWarehouseId);
          }

          const queueEntries = order.queue || [];
          this.activeQueueEntry =
            queueEntries.find(
              q =>
                q.status === WarehouseReleaseQueueStatus.WAITING ||
                q.status === WarehouseReleaseQueueStatus.PROCESSING
            ) ?? null;

          const isTransfer = (order as ReleasingOrder).orderType === 'transfer';
          this.releasingItems = (order.items || []).map(item => {
            const remaining = Math.max(0, item.quantity - (item.releasedQuantity || 0));
            return {
              id: item.id,
              variationId: item.variationId,
              productName: item.variation?.product?.name || 'Unknown',
              variant: item.variation?.name || 'Default',
              sku: item.variation?.sku || 'N/A',
              totalUnits: item.quantity,
              releasedAlready: item.releasedQuantity || 0,
              releaseQuantity: isTransfer ? remaining : null,
              selected: isTransfer ? remaining > 0 : false,
              uom: item.variation?.product?.category?.measurement || 'units',
            };
          });

          this.isLoading = false;
          this.loading = false;
          this.cdr.detectChanges();
        },
        error: () => {
          this.isLoading = false;
          this.loading = false;
          this.apiError = 'Failed to load order details. Please check the order ID or try again.';
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to load order details',
          });
          this.cdr.detectChanges();
        },
      });
  }

  get isRefundOrCancelled(): boolean {
    const blocked = new Set([
      CustomerOrderStatus.CANCEL_REQUESTED,
      CustomerOrderStatus.CANCELLED,
      CustomerOrderStatus.RETURNED,
      CustomerOrderStatus.PARTIALLY_RETURNED,
    ]);
    return !!this.order?.status && blocked.has(this.order.status as CustomerOrderStatus);
  }

  getStatusLabel(): string {
    if (!this.order?.status) return 'Unknown';
    switch (this.order.status) {
      case CustomerOrderStatus.FOR_PICKUP:
        return 'For Pickup';
      case CustomerOrderStatus.FOR_DELIVERY:
        return 'For Delivery';
      case CustomerOrderStatus.IN_TRANSIT:
        return 'In Transit';
      case CustomerOrderStatus.DELIVERED:
        return 'Delivered';
      case CustomerOrderStatus.COMPLETED:
        return 'Completed';
      case CustomerOrderStatus.CANCELLED:
        return 'Cancelled';
      case CustomerOrderStatus.CANCEL_REQUESTED:
        return 'Cancel Requested';
      case CustomerOrderStatus.FOR_RETURN:
        return 'Completed';
      case CustomerOrderStatus.RETURNED:
        return 'Returned';
      case CustomerOrderStatus.PARTIALLY_RETURNED:
        return 'Partially Returned';
      default:
        return this.order.status;
    }
  }

  getStatusStyle(): Record<string, string> {
    const status = this.order?.status;
    if (status === CustomerOrderStatus.IN_TRANSIT) {
      return {
        backgroundColor: '#fff7ed',
        color: '#c2410c',
        border: '1.5px solid #fb923c',
        borderRadius: '1rem',
        fontSize: '0.78rem',
        fontWeight: '600',
        padding: '0.25rem 0.75rem',
      };
    }
    if (status === CustomerOrderStatus.FOR_PICKUP || status === CustomerOrderStatus.FOR_DELIVERY) {
      return {
        backgroundColor: '#dbeafe',
        color: '#1d4ed8',
        border: '1.5px solid #86efac',
        borderRadius: '1rem',
        fontSize: '0.78rem',
        fontWeight: '500',
        padding: '0.25rem 0.75rem',
      };
    }
    if (
      status === CustomerOrderStatus.COMPLETED ||
      status === CustomerOrderStatus.DELIVERED ||
      status === CustomerOrderStatus.FOR_RETURN
    ) {
      return {
        backgroundColor: '#dcfce7',
        color: '#15803d',
        border: '1.5px solid #93c5fd',
        borderRadius: '1rem',
        fontSize: '0.78rem',
        fontWeight: '500',
        padding: '0.25rem 0.75rem',
      };
    }
    if (
      status === CustomerOrderStatus.CANCEL_REQUESTED ||
      status === CustomerOrderStatus.CANCELLED ||
      status === CustomerOrderStatus.RETURNED ||
      status === CustomerOrderStatus.PARTIALLY_RETURNED
    ) {
      return {
        backgroundColor: '#fef2f2',
        color: '#b91c1c',
        border: '1.5px solid #fecaca',
        borderRadius: '1rem',
        fontSize: '0.78rem',
        fontWeight: '500',
        padding: '0.25rem 0.75rem',
      };
    }
    return {
      backgroundColor: '#f3f4f6',
      color: '#374151',
      border: '1.5px solid #d1d5db',
      borderRadius: '1rem',
      fontSize: '0.78rem',
      fontWeight: '500',
      padding: '0.25rem 0.75rem',
    };
  }

  getFulfillmentLabel(): string {
    if (!this.order?.status) return 'N/A';
    if (this.order.status === CustomerOrderStatus.FOR_PICKUP) return 'Pick up';
    if (this.order.status === CustomerOrderStatus.FOR_DELIVERY) return 'Delivery';
    return this.order.shippingMethod || 'N/A';
  }

  get isDeliveryOrder(): boolean {
    return (
      this.order?.shippingMethod?.toLowerCase() !== 'pickup' &&
      this.order?.status !== CustomerOrderStatus.FOR_PICKUP
    );
  }

  get isTransferOrder(): boolean {
    return (this.order as ReleasingOrder | null)?.orderType === 'transfer';
  }

  get formattedOrderId(): string {
    if (!this.order) return '';
    const o = this.order as ReleasingOrder;
    if (o.orderType === 'transfer') {
      return o.trackingId || (o.trackingIdNumber != null ? String(o.trackingIdNumber) : '') || o.name || (o.id ? `TO-${o.id}` : '');
    }
    if (o.trackingId) {
      return o.trackingId;
    }
    if (o.trackingIdNumber != null) {
      const val = String(o.trackingIdNumber);
      return val.startsWith('ORD-') || val.startsWith('TO-') ? val : `ORD-${val.padStart(6, '0')}`;
    }
    return o.id ? `ORD-${o.id}` : '';
  }

  get isFullyReleased(): boolean {
    return this.releasingItems.every(i => i.releasedAlready >= i.totalUnits);
  }

  get isInQueue(): boolean {
    return this.activeQueueEntry !== null;
  }

  get canRelease(): boolean {
    if (this.isTransferOrder) {
      return true;
    }
    return this.activeQueueEntry?.status === WarehouseReleaseQueueStatus.PROCESSING;
  }

  get isConfirmDisabled(): boolean {
    if (this.isLoading) return true;
    if (!this.canRelease) return true;

    const hasItems = this.selectedItems.length > 0;
    const hasChecker = !!this.selectedCheckerId;
    const hasMedia = this.releaseMedia.length > 0;
    const hasDeliveryDetails =
      !this.isDeliveryOrder || (!!this.courier.trim() && !!this.plateNumber.trim());
    return !hasItems || !hasChecker || !hasMedia || !hasDeliveryDetails;
  }

  onAddToQueue(): void {
    if (!this.order || !this.selectedWarehouseId) return;

    this.confirmationService.confirm({
      header: 'Add To Queue',
      message: 'Add this order to the release queue for the selected warehouse?',
      icon: 'pi pi-list-check',
      acceptLabel: 'Add To Queue',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-primary',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.apiService
          .addToQueue(this.order!.trackingIdNumber, this.selectedWarehouseId!)
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: () => {
              this.messageService.add({
                severity: 'success',
                summary: 'Queued',
                detail: 'Order added to the release queue successfully.',
              });
              if (this.orderId) this.loadOrderDetails(this.orderId);
            },
            error: () => {
              this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: 'Failed to add the order to the release queue.',
              });
            },
          });
      },
    });
  }

  onRemoveFromQueue(): void {
    if (!this.activeQueueEntry) return;

    this.confirmationService.confirm({
      header: 'Remove From Queue',
      message: 'Remove this order from the release queue?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Remove',
      rejectLabel: 'Keep In Queue',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.apiService
          .cancelQueue(this.activeQueueEntry!.id)
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: () => {
              this.messageService.add({
                severity: 'info',
                summary: 'Removed',
                detail: 'Order removed from the release queue successfully.',
              });
              if (this.orderId) this.loadOrderDetails(this.orderId);
            },
            error: () => {
              this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: 'Failed to remove the order from the queue.',
              });
            },
          });
      },
    });
  }

  onBeginProcessing(): void {
    if (!this.activeQueueEntry) return;

    this.confirmationService.confirm({
      header: 'Set for Dispatch',
      message: 'Start processing this order for dispatch?',
      icon: 'pi pi-play-circle',
      acceptLabel: 'Confirm',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-primary',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.apiService
          .beginProcessing(this.activeQueueEntry!.id)
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: () => {
              this.messageService.add({
                severity: 'success',
                summary: 'Processing Started',
                detail: 'Order is now ready for dispatch.',
              });
              if (this.orderId) this.loadOrderDetails(this.orderId);
            },
            error: () => {
              this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: 'Failed to start processing the order.',
              });
            },
          });
      },
    });
  }

  private buildReceiptMenuItems(): void {
    this.receiptMenuItemsMap = {};
    this.deliveryReceiptMenuItemsMap = {};
    this.releaseHistory.forEach(h => {
      this.receiptMenuItemsMap[h.id] = [
        {
          label: 'Download',
          icon: 'pi pi-download',
          command: () => this.onDownloadReceipt(h.id),
        },
        {
          label: 'Print',
          icon: 'pi pi-print',
          command: () => this.onPrintReceipt(h.id),
        },
      ];

      if (!this.isTransferOrder) {
        this.deliveryReceiptMenuItemsMap[h.id] = [
          {
            label: 'Download',
            icon: 'pi pi-download',
            command: () => this.onDownloadDeliveryReceipt(h.id),
          },
          {
            label: 'Print',
            icon: 'pi pi-print',
            command: () => this.onPrintDeliveryReceipt(h.id),
          },
        ];
      }
    });
  }

  toggleHistoryImages(id: string): void {
    if (this.expandedHistoryImages.has(id)) {
      this.expandedHistoryImages.delete(id);
    } else {
      this.expandedHistoryImages.add(id);
    }
    this.cdr.detectChanges();
  }

  isHistoryImagesExpanded(id: string): boolean {
    return this.expandedHistoryImages.has(id);
  }

  onDownloadReceipt(releaseId: string): void {
    if (this.downloadingReceiptIds.has(releaseId)) return;
    const history = this.releaseHistory.find(h => h.id === releaseId);
    const fileName = history?.releaseName || `Release-${releaseId}`;

    this.downloadingReceiptIds.add(releaseId);
    this.messageService.add({
      severity: 'info',
      summary: 'Downloading PDF',
      detail: `Preparing ${fileName}.pdf...`,
    });
    this.cdr.markForCheck();

    this.apiService
      .downloadPdf(releaseId)
      .pipe(
        finalize(() => {
          this.downloadingReceiptIds.delete(releaseId);
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: blob => {
          if (!blob.size) {
            this.messageService.add({
              severity: 'error',
              summary: 'Invalid File',
              detail: 'The release form file is empty.',
            });
            return;
          }

          const fileBlob =
            blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' });
          const url = window.URL.createObjectURL(fileBlob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${fileName}.pdf`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          window.URL.revokeObjectURL(url);

          this.messageService.add({
            severity: 'success',
            summary: 'Download Complete',
            detail: `${fileName}.pdf downloaded successfully.`,
          });
        },
        error: () => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to download release form PDF.',
          });
        },
      });
  }

  onPrintReceipt(releaseId: string): void {
    if (this.downloadingReceiptIds.has(releaseId)) return;
    this.downloadingReceiptIds.add(releaseId);
    this.messageService.add({
      severity: 'info',
      summary: 'Preparing Print',
      detail: 'Fetching release form PDF for printing...',
    });
    this.cdr.markForCheck();

    this.apiService
      .downloadPdf(releaseId)
      .pipe(
        finalize(() => {
          this.downloadingReceiptIds.delete(releaseId);
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: blob => {
          if (!blob.size) {
            this.messageService.add({
              severity: 'error',
              summary: 'Invalid File',
              detail: 'The release form file is empty and cannot be printed.',
            });
            return;
          }

          const fileBlob =
            blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' });
          const url = window.URL.createObjectURL(fileBlob);
          const iframe = document.createElement('iframe');
          iframe.style.position = 'fixed';
          iframe.style.width = '0';
          iframe.style.height = '0';
          iframe.style.border = '0';
          iframe.src = url;
          document.body.appendChild(iframe);

          let cleanedUp = false;
          const cleanup = () => {
            if (cleanedUp) {
              return;
            }
            cleanedUp = true;

            if (iframe.parentNode) {
              document.body.removeChild(iframe);
            }
            window.URL.revokeObjectURL(url);
          };

          iframe.onload = () => {
            const frameWindow = iframe.contentWindow;
            if (!frameWindow) {
              cleanup();
              return;
            }

            frameWindow.addEventListener('afterprint', cleanup, { once: true });
            frameWindow.addEventListener('pagehide', cleanup, { once: true });

            setTimeout(() => {
              frameWindow.focus();
              frameWindow.print();
            }, 250);
          };

          setTimeout(cleanup, 120000);
        },
        error: () => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to retrieve release form PDF for printing.',
          });
        },
      });
  }

  onDownloadDeliveryReceipt(releaseId: string): void {
    if (this.isTransferOrder) return;
    if (this.downloadingDeliveryReceiptIds.has(releaseId)) return;
    const history = this.releaseHistory.find(h => h.id === releaseId);
    const fileName = this.buildDeliveryReceiptFileName(history, releaseId);

    this.downloadingDeliveryReceiptIds.add(releaseId);
    this.messageService.add({
      severity: 'info',
      summary: 'Downloading PDF',
      detail: `Preparing ${fileName}.pdf...`,
    });
    this.cdr.markForCheck();

    this.apiService
      .downloadDeliveryReceiptPdf(releaseId)
      .pipe(
        finalize(() => {
          this.downloadingDeliveryReceiptIds.delete(releaseId);
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: blob => {
          if (!blob.size) {
            this.messageService.add({
              severity: 'error',
              summary: 'Invalid File',
              detail: 'The delivery receipt file is empty.',
            });
            return;
          }

          const fileBlob =
            blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' });
          const url = window.URL.createObjectURL(fileBlob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${fileName}.pdf`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          window.URL.revokeObjectURL(url);

          this.messageService.add({
            severity: 'success',
            summary: 'Download Complete',
            detail: `${fileName}.pdf downloaded successfully.`,
          });
        },
        error: () => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to download delivery receipt PDF.',
          });
        },
      });
  }

  private buildDeliveryReceiptFileName(history: ReleaseForm | undefined, releaseId: string): string {
    if (!history?.releaseName) return `DR-${releaseId}`;
    return history.releaseName.replace(/^REL-/, 'DR-');
  }

  onPrintDeliveryReceipt(releaseId: string): void {
    if (this.isTransferOrder) return;
    if (this.downloadingDeliveryReceiptIds.has(releaseId)) return;
    this.downloadingDeliveryReceiptIds.add(releaseId);
    this.messageService.add({
      severity: 'info',
      summary: 'Preparing Print',
      detail: 'Fetching delivery receipt PDF for printing...',
    });
    this.cdr.markForCheck();

    this.apiService
      .downloadDeliveryReceiptPdf(releaseId)
      .pipe(
        finalize(() => {
          this.downloadingDeliveryReceiptIds.delete(releaseId);
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: blob => {
          if (!blob.size) {
            this.messageService.add({
              severity: 'error',
              summary: 'Invalid File',
              detail: 'The delivery receipt file is empty and cannot be printed.',
            });
            return;
          }

          const fileBlob =
            blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' });
          const url = window.URL.createObjectURL(fileBlob);
          const iframe = document.createElement('iframe');
          iframe.style.position = 'fixed';
          iframe.style.width = '0';
          iframe.style.height = '0';
          iframe.style.border = '0';
          iframe.src = url;
          document.body.appendChild(iframe);

          let cleanedUp = false;
          const cleanup = () => {
            if (cleanedUp) return;
            cleanedUp = true;
            if (iframe.parentNode) document.body.removeChild(iframe);
            window.URL.revokeObjectURL(url);
          };

          iframe.onload = () => {
            const frameWindow = iframe.contentWindow;
            if (!frameWindow) {
              cleanup();
              return;
            }
            frameWindow.addEventListener('afterprint', cleanup, { once: true });
            frameWindow.addEventListener('pagehide', cleanup, { once: true });
            setTimeout(() => {
              frameWindow.focus();
              frameWindow.print();
            }, 250);
          };

          setTimeout(cleanup, 120000);
        },
        error: () => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to retrieve delivery receipt PDF for printing.',
          });
        },
      });
  }

  selectAll(): void {
    if (this.isTransferOrder) return;
    this.releasingItems.forEach(item => {
      if (item.totalUnits > item.releasedAlready) {
        item.selected = true;
        item.releaseQuantity = item.totalUnits - item.releasedAlready;
      }
    });
  }

  deselectAll(): void {
    if (this.isTransferOrder) return;
    this.releasingItems.forEach(item => {
      item.selected = false;
      item.releaseQuantity = null;
    });
  }

  onItemSelectionChange(item: ReleasingItem): void {
    if (this.isTransferOrder) {
      item.selected = true;
      item.releaseQuantity = Math.max(0, item.totalUnits - item.releasedAlready);
      return;
    }
    if (item.selected) {
      item.releaseQuantity = item.totalUnits - item.releasedAlready;
    } else {
      item.releaseQuantity = null;
    }
  }

  onReleaseImageUpload(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files) return;
    Array.from(input.files).forEach(file => {
      if (!isImageFile(file)) {
        this.messageService.add({
          severity: 'error',
          summary: 'Invalid File Type',
          detail: `"${file.name}" is not a supported image. Only JPG, PNG, and WEBP photos are allowed.`,
        });
        return;
      }
      const maxMb = 5;
      if (file.size > maxMb * 1024 * 1024) {
        this.messageService.add({
          severity: 'warn',
          summary: 'File Too Large',
          detail: `Image "${file.name}" exceeds the ${maxMb}MB limit.`,
        });
        return;
      }
      this.releaseMedia.push({ file, preview: URL.createObjectURL(file), isVideo: false });
    });
    input.value = '';
  }

  onRemoveImage(index: number): void {
    this.releaseMedia.splice(index, 1);
  }

  private resetForm(): void {
    this.selectedCheckerId = null;
    this.releaseMedia = [];
    this.courier = '';
    this.plateNumber = '';
    this.cdr.detectChanges();
  }

  get selectedItems(): ReleasingItem[] {
    return this.releasingItems.filter(i => i.selected && (i.releaseQuantity || 0) > 0);
  }

  get totalReleasing(): string {
    const selected = this.selectedItems;
    if (selected.length === 0) return '0 Items';

    const byUom = selected.reduce(
      (acc, item) => {
        const uom = (item.uom || 'units').toLowerCase();
        acc[uom] = (acc[uom] || 0) + (item.releaseQuantity || 0);
        return acc;
      },
      {} as Record<string, number>
    );

    const uomStrings = Object.entries(byUom).map(([uom, qty]) => {
      const capitalized = uom.charAt(0).toUpperCase() + uom.slice(1);
      return `${qty} ${capitalized}`;
    });

    return `${selected.length} Items (${uomStrings.join(', ')})`;
  }

  onCancel(): void {
    this.router.navigate(['/releasing'], {
      queryParams: this.route.snapshot.queryParams,
    });
  }

  onConfirmRelease(): void {
    const selected = this.selectedItems;
    if (selected.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'No Items Selected',
        detail: 'Please select items and set release quantities.',
      });
      return;
    }
    if (!this.selectedCheckerId) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Supervisor Required',
        detail: 'Please select a warehouse supervisor who checked this release.',
      });
      return;
    }
    if (this.releaseMedia.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Proof Required',
        detail: 'Please upload at least one image or video proof before releasing items.',
      });
      return;
    }
    if (this.isDeliveryOrder) {
      if (!this.courier.trim()) {
        this.messageService.add({
          severity: 'warn',
          summary: 'Courier Required',
          detail: 'Please enter the courier / driver name for this delivery release.',
        });
        return;
      }
      if (!this.plateNumber.trim()) {
        this.messageService.add({
          severity: 'warn',
          summary: 'Plate Number Required',
          detail: 'Please enter the vehicle plate number or info for this delivery release.',
        });
        return;
      }
    }
    if (!this.selectedWarehouseId || !this.orderId) return;

    const deliveryDetails = this.isDeliveryOrder
      ? [
          this.courier.trim() ? `Courier: ${this.courier.trim()}` : null,
          this.plateNumber.trim() ? `Plate: ${this.plateNumber.trim()}` : null,
        ]
          .filter(Boolean)
          .join(' | ')
      : null;

    const deliveryNote = deliveryDetails ? ` (${deliveryDetails})` : '';

    this.confirmationService.confirm({
      header: 'Confirm Release',
      message: `Are you sure you want to release ${selected.length} item(s)${deliveryNote}? This action will reduce inventory levels.`,
      icon: 'pi pi-exclamation-triangle',
      acceptButtonProps: {
        severity: 'primary',
      },
      rejectButtonProps: {
        severity: 'secondary',
        outlined: true,
      },
      accept: () => {
        const items: Record<string, number> = {};
        if (this.isTransferOrder) {
          this.releasingItems.forEach(i => {
            const remaining = Math.max(0, i.totalUnits - i.releasedAlready);
            if (remaining > 0) {
              items[String(i.id)] = remaining;
            }
          });
        } else {
          selected.forEach(i => {
            items[String(i.id)] = i.releaseQuantity || 0;
          });
        }

        const dto = {
          customerOrderId: this.order!.id,
          warehouseId: this.selectedWarehouseId!,
          checkedBy: this.selectedCheckerId!,
          items,
          courier: this.isDeliveryOrder ? (this.courier.trim() || null) : null,
          plateNumber: this.isDeliveryOrder ? (this.plateNumber.trim() || null) : null,
        };

        const evidence = this.releaseMedia.map(m => m.file);

        this.isReleasing = true;
        this.apiService.store(dto, evidence).subscribe({
          next: () => {
            this.isReleasing = false;
            this.messageService.add({
              severity: 'success',
              summary: 'Released',
              detail: 'Items released successfully',
            });
            this.resetForm();
            if (this.orderId) this.loadOrderDetails(this.orderId);
          },
          error: () => {
            this.isReleasing = false;
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Failed to release items',
            });
          },
        });
      },
    });
  }

  navigateToRelease(): void {
    this.router.navigate(['/releasing'], {
      queryParams: this.route.snapshot.queryParams,
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.releaseMedia.forEach(m => window.URL.revokeObjectURL(m.preview));
    this.deliveryMedia.forEach(m => window.URL.revokeObjectURL(m.preview));
  }
}

