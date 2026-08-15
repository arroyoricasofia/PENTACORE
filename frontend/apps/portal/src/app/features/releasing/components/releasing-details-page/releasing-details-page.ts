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
import { getImageUrl } from '../../../../core/services/get-image-url';
import { ReleasingApiService } from '../../services/releasing-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { CustomerOrdersApiService } from '../../../orders/services/customer-orders-api';

import {
  CustomerOrder,
  CustomerOrderStatus,
  ReleaseForm,
  User,
  Warehouse,
  WarehouseReleaseQueueDto,
  WarehouseReleaseQueueStatus,
  PermissionAction,
} from '@pentacore/models';
import { Subject, takeUntil } from 'rxjs';
import { AuthService } from '../../../../core/services/auth-service';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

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
  private customerOrdersApi = inject(CustomerOrdersApiService);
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

  warehouseStaff: User[] = [];
  selectedCheckerId: string | null = null;
  isReleasing = false;

  /** Active queue entry for this order (if any) */
  activeQueueEntry: WarehouseReleaseQueueDto | null = null;

  get canMarkDelivered(): boolean {
    return (
      this.order?.status === CustomerOrderStatus.IN_TRANSIT &&
      this.authService.hasPermission(PermissionAction.RELEASING_MANAGE)
    );
  }

  onMarkDelivered(): void {
    if (!this.order) return;

    this.confirmationService.confirm({
      header: 'Confirm Delivery',
      message: `Are you sure you want to mark order #${this.order.trackingId} as Delivered?`,
      icon: 'pi pi-truck',
      acceptLabel: 'Mark Delivered',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-success',
      accept: () => {
        this.loading = true;
        this.customerOrdersApi
          .update(this.order!.id, { status: CustomerOrderStatus.DELIVERED })
          .subscribe({
            next: () => {
              this.messageService.add({
                severity: 'success',
                summary: 'Order Delivered',
                detail: `Order #${this.order!.trackingId} is now marked as Delivered.`,
              });
              this.loading = false;
              if (this.orderId) this.loadOrderDetails(this.orderId);
            },
            error: (err: { error?: { message?: string } }) => {
              this.loading = false;
              this.messageService.add({
                severity: 'error',
                summary: 'Update Failed',
                detail: err.error?.message || 'Could not update order status to Delivered.',
              });
              this.cdr.markForCheck();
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

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadWarehouses(): void {
    const warehouses$ = this.authService.hasPermission(PermissionAction.WAREHOUSE_READ)
      ? this.warehouseApi.getAll()
      : this.warehouseApi.getMyWarehouses();

    warehouses$.pipe(takeUntil(this.destroy$)).subscribe(warehouses => {
      this.warehouseOptions = warehouses;

      // If the user only has access to a single warehouse, auto-select it and
      // treat the warehouse context as satisfied — no need to force them through
      // a URL query param when there's no real choice to make.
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
    this.warehouseApi
      .getById(warehouseId, true)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: res => {
          const allStaff = res.staff || [];
          this.warehouseStaff = allStaff.filter(staff =>
            staff.roles?.some(role => {
              const name = (role.roleName || '').toLowerCase();
              const slug = (role.slug || '').toLowerCase();
              return (
                name === 'warehouse supervisor' ||
                slug === 'warehouse-supervisor' ||
                name.includes('supervisor')
              );
            })
          );
          this.cdr.detectChanges();
        },
      });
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
          this.order = order;
          this.releaseHistory = order.releaseForms || [];
          this.buildReceiptMenuItems();
          this.selectedWarehouseId = order.warehouseId;

          if (this.selectedWarehouseId) {
            this.loadWarehouseStaff(this.selectedWarehouseId);
          }

          // Determine active queue entry
          const queueEntries = order.queue || [];
          this.activeQueueEntry =
            queueEntries.find(
              q =>
                q.status === WarehouseReleaseQueueStatus.WAITING ||
                q.status === WarehouseReleaseQueueStatus.PROCESSING
            ) ?? null;

          // Map items to releasing items
          this.releasingItems = (order.items || []).map(item => ({
            id: item.id,
            variationId: item.variationId,
            productName: item.variation?.product?.name || 'Unknown',
            variant: item.variation?.name || 'Default',
            sku: item.variation?.sku || 'N/A',
            totalUnits: item.quantity,
            releasedAlready: item.releasedQuantity || 0,
            releaseQuantity: null,
            selected: false,
            uom: item.variation?.product?.category?.measurement || 'units',
          }));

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

  // ── Status Helpers ───────────────────────────────────────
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

  get isFullyReleased(): boolean {
    return this.releasingItems.every(i => i.releasedAlready >= i.totalUnits);
  }

  get isInQueue(): boolean {
    return this.activeQueueEntry !== null;
  }

  get canRelease(): boolean {
    return this.activeQueueEntry?.status === WarehouseReleaseQueueStatus.PROCESSING;
  }

  get isConfirmDisabled(): boolean {
    if (this.isLoading) return true;
    if (!this.canRelease) return true;

    const hasItems = this.selectedItems.length > 0;
    const hasChecker = !!this.selectedCheckerId;
    return !hasItems || !hasChecker;
  }

  // ── Queue Actions ────────────────────────────────────────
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

  // ── Receipt ──────────────────────────────────────────────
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
    const history = this.releaseHistory.find(h => h.id === releaseId);
    const fileName = history?.releaseName || `Release-${releaseId}`;

    this.apiService.downloadPdf(releaseId).subscribe(blob => {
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
    });
  }

  onPrintReceipt(releaseId: string): void {
    this.apiService.downloadPdf(releaseId).subscribe(
      blob => {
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

          // Cleanup only after print lifecycle events; avoid killing iframe early.
          frameWindow.addEventListener('afterprint', cleanup, { once: true });
          frameWindow.addEventListener('pagehide', cleanup, { once: true });

          // Delay slightly so PDF renderer can finish painting before print is called.
          setTimeout(() => {
            frameWindow.focus();
            frameWindow.print();
          }, 250);
        };

        // Final safety fallback in case browser never emits print lifecycle events.
        setTimeout(cleanup, 120000);
      },
      () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to retrieve release form PDF for printing.',
        });
      }
    );
  }

  onDownloadDeliveryReceipt(releaseId: string): void {
    const history = this.releaseHistory.find(h => h.id === releaseId);
    const fileName = history?.releaseName
      ? `${history.releaseName}-delivery-receipt`
      : `Delivery-Receipt-${releaseId}`;

    this.apiService.downloadDeliveryReceiptPdf(releaseId).subscribe(blob => {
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
    });
  }

  onPrintDeliveryReceipt(releaseId: string): void {
    this.apiService.downloadDeliveryReceiptPdf(releaseId).subscribe(
      blob => {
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
      () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to retrieve delivery receipt PDF for printing.',
        });
      }
    );
  }

  // ── Item Selection ───────────────────────────────────────
  selectAll(): void {
    this.releasingItems.forEach(item => {
      if (item.totalUnits > item.releasedAlready) {
        item.selected = true;
        item.releaseQuantity = item.totalUnits - item.releasedAlready;
      }
    });
  }

  deselectAll(): void {
    this.releasingItems.forEach(item => {
      item.selected = false;
      item.releaseQuantity = null;
    });
  }

  onItemSelectionChange(item: ReleasingItem): void {
    if (item.selected) {
      item.releaseQuantity = item.totalUnits - item.releasedAlready;
    } else {
      item.releaseQuantity = null;
    }
  }

  // ── Media Upload ─────────────────────────────────────────
  private readonly VIDEO_EXTS = new Set(['mp4', 'mov', 'avi', 'mkv', 'webm']);

  onReleaseImageUpload(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files) return;
    Array.from(input.files).forEach(file => {
      const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
      const isVideo = this.VIDEO_EXTS.has(ext);
      const maxMb = isVideo ? 20 : 5;
      if (file.size > maxMb * 1024 * 1024) {
        this.messageService.add({
          severity: 'warn',
          summary: 'File Too Large',
          detail: `${isVideo ? 'Video' : 'Image'} "${file.name}" exceeds the ${maxMb}MB limit.`,
        });
        return;
      }
      this.releaseMedia.push({ file, preview: URL.createObjectURL(file), isVideo });
    });
    input.value = '';
  }

  onRemoveImage(index: number): void {
    this.releaseMedia.splice(index, 1);
  }

  private resetForm(): void {
    this.selectedCheckerId = null;
    this.releaseMedia = [];
    this.cdr.detectChanges();
  }

  // ── Confirmation ─────────────────────────────────────────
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
    if (!this.selectedWarehouseId || !this.orderId) return;

    this.confirmationService.confirm({
      header: 'Confirm Release',
      message: `Are you sure you want to release ${selected.length} item(s)? This action will reduce inventory levels.`,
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
        selected.forEach(i => {
          items[String(i.id)] = i.releaseQuantity || 0;
        });

        const dto = {
          customerOrderId: this.order!.id,
          warehouseId: this.selectedWarehouseId!,
          checkedBy: this.selectedCheckerId!,
          items,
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
            // Reload to show changes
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
}
