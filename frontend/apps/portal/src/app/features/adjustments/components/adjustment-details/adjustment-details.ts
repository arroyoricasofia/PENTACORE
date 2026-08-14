import { Title, DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Component, OnInit, inject, signal, ChangeDetectorRef, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { TextareaModule } from 'primeng/textarea';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { SkeletonModule } from 'primeng/skeleton';
import { ToastModule } from 'primeng/toast';
import { MessageModule } from 'primeng/message';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { MessageService, ConfirmationService } from 'primeng/api';
import { DialogModule } from 'primeng/dialog';
import {
  Adjustment,
  AdjustmentStatus,
  SupplyType,
  User,
  Variation,
  WarehouseStock,
  PermissionAction,
  FileDto,
} from '@pentacore/models';
import { AdjustmentApiService } from '../../services/adjustment-api';
import { AuthService } from '../../../../core/services/auth-service';
import { getImageUrl } from '../../../../core/services/get-image-url';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

/**
 * BACKEND LIMITATION — Pivot Field Names (`__pivot_supply`, `__pivot_quantity`):
 *
 * The `Adjustment` model (backend/api/app/models/adjustment.ts) defines a
 * `@manyToMany(() => Variation)` relationship with `pivotColumns: ['supply', 'quantity']`.
 * AdonisJS Lucid serializes ManyToMany pivot columns with a `__pivot_` prefix on
 * each related Variation JSON object. No separate `AdjustmentItem` DTO exists in
 * `packages/models/src/Dtos/adjustment/` — only `adjustment.dto.ts` is present.
 * The pivot data is therefore only accessible through `__pivot_supply` and
 * `__pivot_quantity` on each item in the serialized response.
 *
 * RECOMMENDED BACKEND WORK: Create a dedicated `AdjustmentItem` DTO in
 * `packages/models/` with clean field names (`supply`, `quantity`, `variationId`)
 * and a custom serializer in the backend service to flatten pivot columns.
 *
 * BACKEND LIMITATION — Source Order:
 *
 * The `Adjustment` model does not define a relationship to `InventoryOrder`,
 * `PurchaseOrder`, or `TransferOrder`. The `AdjustmentsService.getAdjustmentDetails()`
 * method only preloads: `supervisor`, `warehouse`, `creator`, `completer`, and
 * `items` (with product). The `Adjustment` DTO (`packages/models/src/Dtos/
 * adjustment/adjustment.dto.ts`) has no source order field. Source order
 * information is unavailable until the backend adds this relationship and
 * exposes it in the DTO.
 *
 * RECOMMENDED BACKEND WORK: Add a `belongsTo` or `hasOne` relationship from
 * `Adjustment` to `InventoryOrder` and expose it in the `Adjustment` DTO.
 */
interface AdjustmentItemVariation extends Variation {
  /** AdonisJS pivot column — no AdjustmentItem DTO provides a cleaner name */
  __pivot_supply: SupplyType;
  /** AdonisJS pivot column — no AdjustmentItem DTO provides a cleaner name */
  __pivot_quantity: number;
  /** Preloaded by backend filtered by warehouse */
  stocks: WarehouseStock[] | null;
}

/** The backend `getAdjustmentDetails()` preloads `items` but the
 *  shared Adjustment DTO doesn't declare that field. This local
 *  extension models the actual API response shape.
 */
interface AdjustmentWithItems extends Adjustment {
  items?: AdjustmentItemVariation[];
  attachments?: FileDto[];
}

/**
 * Maps a SupplyType enum value to its human-readable label.
 *
 * BACKEND LIMITATION — No Shared Pipe: The `shared/pipes/` directory contains
 * only `.gitkeep` — no shared pipe or utility exists anywhere in the portal
 * codebase for SupplyType-to-label mapping. The `SupplyType` enum values are
 * raw slugs ('good', 'semi_damaged', 'damaged') that are not display-friendly.
 * This local function is a temporary UI concern until a shared `SupplyTypePipe`
 * is created in `shared/pipes/` and adopted across all features.
 */
function getSupplyLabel(value: string): string {
  switch (value) {
    case SupplyType.GOOD:
      return 'Usable Supply';
    case SupplyType.SEMI_DAMAGED:
      return 'Semi Damaged';
    case SupplyType.DAMAGED:
      return 'Damaged';
    default:
      return value;
  }
}

@Component({
  selector: 'app-adjustment-details',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    TableModule,
    TextareaModule,
    ProgressSpinnerModule,
    ToastModule,
    ConfirmDialogModule,
    MessageModule,
    SkeletonModule,
    DialogModule,
  ],
  providers: [MessageService],
  templateUrl: './adjustment-details.html',
  styleUrl: './adjustment-details.scss',
})
export class AdjustmentDetails implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private adjustmentApi = inject(AdjustmentApiService);
  private messageService = inject(MessageService);
  protected authService = inject(AuthService);
  private confirmationService = inject(ConfirmationService);
  private cdr = inject(ChangeDetectorRef);
  private sanitizer = inject(DomSanitizer);
  protected PermissionAction = PermissionAction;
  protected getImageUrl = getImageUrl;

  // Preview modals
  showPreviewModal = false;
  previewUrl = '';
  safePreviewUrl: SafeResourceUrl | null = null;
  previewType: 'image' | 'video' | 'pdf' | 'other' = 'other';
  previewTitle = '';

  // ── State (Signals) ───────────────────────────────────────
  adjustment = signal<AdjustmentWithItems | null>(null);
  isLoading = signal<boolean>(false);
  isSubmitting = signal<boolean>(false);
  errorMessage = signal<string | null>(null);

  remarks = '';
  selectedAction: 'accept' | 'reject' | null = null;

  canCancel = computed(() => {
    const adj = this.adjustment();
    const user = this.authService.currentUser();
    return adj?.status === AdjustmentStatus.PENDING && adj?.createdBy === user?.id;
  });

  hasNegativeNewStock = computed(() => {
    return this.items.some(item => this.getNewStock(item) < 0);
  });

  get isPending(): boolean {
    return this.adjustment()?.status === AdjustmentStatus.PENDING;
  }

  get items(): AdjustmentItemVariation[] {
    return this.adjustment()?.items ?? [];
  }

  ngOnInit(): void {
    this.titleService.setTitle(`Adjustment Details | ${this.brandThemeService.companyName()}`);
    const id = this.route.snapshot.queryParamMap.get('id');

    if (id) {
      this.loadAdjustment(id);
    }
  }

  loadAdjustment(id: string): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.cdr.detectChanges();

    this.adjustmentApi.get(id).subscribe({
      next: adjustment => {
        this.adjustment.set(adjustment as AdjustmentWithItems);
        this.isLoading.set(false);
        this.cdr.detectChanges();
      },
      error: (err: HttpErrorResponse) => {
        console.error('[AdjustmentDetails] error loading adjustment:', err);
        const msg = err.error?.message || err.message || 'Failed to load adjustment details';
        this.errorMessage.set(msg);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: msg,
          life: 4000,
        });
        this.isLoading.set(false);
        this.cdr.detectChanges();
      },
    });
  }

  // ── Item helpers ──────────────────────────────────────────
  getItemProductName(item: AdjustmentItemVariation): string {
    return item.product?.name ?? 'Unknown Product';
  }

  getItemVariant(item: AdjustmentItemVariation): string {
    return item.name ?? '';
  }

  getItemSku(item: AdjustmentItemVariation): string {
    return item.sku ?? 'N/A';
  }

  getItemSupply(item: AdjustmentItemVariation): string {
    return getSupplyLabel(item.__pivot_supply ?? '');
  }

  getItemQuantity(item: AdjustmentItemVariation): number {
    return item.__pivot_quantity ?? 0;
  }

  getItemStock(item: AdjustmentItemVariation): number {
    if (!item.stocks || item.stocks.length === 0) return 0;
    // Handle both raw model and serialized JSON property names
    const stock = item.stocks[0] as WarehouseStock & { good_stock?: number; semi_damaged?: number };
    const supplyType = item.__pivot_supply;

    switch (supplyType) {
      case SupplyType.GOOD:
        return stock.good ?? stock.good_stock ?? 0;
      case SupplyType.SEMI_DAMAGED:
        return stock.semi_damaged ?? stock.semiDamaged ?? 0;
      case SupplyType.DAMAGED:
        return stock.damaged ?? 0;
      default:
        return 0;
    }
  }

  getNewStock(item: AdjustmentItemVariation): number {
    return this.getItemStock(item) + this.getItemQuantity(item);
  }

  // ── File icon helper ──────────────────────────────────────
  getFileIcon(type: string): string {
    switch (type) {
      case 'image':
        return 'pi pi-image';
      case 'order':
        return 'pi pi-file-edit';
      default:
        return 'pi pi-file';
    }
  }

  // ── User display name ─────────────────────────────────────
  getUserName(user: User | null): string {
    if (!user) return '';
    if (user.name) return user.name;
    if (user.firstName || user.lastName) {
      return `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim();
    }
    return user.email ?? '';
  }

  // ── Actions ───────────────────────────────────────────────
  onAccept(): void {
    this.selectedAction = 'accept';
  }

  onReject(): void {
    this.selectedAction = 'reject';
  }

  onConfirm(): void {
    if (!this.adjustment() || !this.selectedAction) return;

    this.isSubmitting.set(true);
    this.cdr.detectChanges();

    const id = this.adjustment()!.id;
    const apiCall =
      this.selectedAction === 'accept'
        ? this.adjustmentApi.approve(id)
        : this.adjustmentApi.reject(id);

    apiCall.subscribe({
      next: () => {
        this.isSubmitting.set(false);
        const toastParam = this.selectedAction === 'accept' ? 'accepted' : 'rejected';
        this.router.navigate(['/adjustments'], {
          queryParams: {
            toast: toastParam,
            updatedId: id,
            updatedStatus: this.selectedAction === 'accept' ? 'approved' : 'cancelled',
          },
        });
      },
      error: () => {
        this.isSubmitting.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: `Failed to ${this.selectedAction === 'accept' ? 'approve' : 'reject'} adjustment`,
          life: 4000,
        });
        this.cdr.detectChanges();
      },
    });
  }

  onBack(): void {
    this.router.navigate(['/adjustments']);
  }

  onCancel(): void {
    const id = this.adjustment()?.id;
    if (!id) return;

    this.confirmationService.confirm({
      message:
        'Are you sure you want to cancel this adjustment request? This will permanently delete it.',
      header: 'Cancel Adjustment',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, Cancel It',
      rejectLabel: 'No, Keep It',
      acceptButtonStyleClass: 'p-button-danger p-button-text',
      rejectButtonStyleClass: 'p-button-text p-button-secondary',
      accept: () => {
        this.isLoading.set(true);
        this.cdr.detectChanges();

        this.adjustmentApi.delete(id).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Cancelled',
              detail: 'Adjustment request has been cancelled and removed',
              life: 3000,
            });
            setTimeout(() => {
              this.router.navigate(['/adjustments']);
            }, 500);
          },
          error: () => {
            this.isLoading.set(false);
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Failed to cancel adjustment',
              life: 4000,
            });
            this.cdr.detectChanges();
          },
        });
      },
    });
  }

  protected getFileType(filename: string): 'image' | 'video' | 'pdf' | 'other' {
    const ext = filename.split('.').pop()?.toLowerCase() || '';
    if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'].includes(ext)) return 'image';
    if (['mp4', 'webm', 'ogg', 'mov'].includes(ext)) return 'video';
    if (ext === 'pdf') return 'pdf';
    return 'other';
  }

  previewAttachment(file: FileDto): void {
    if (!file.url) return;
    const name = file.originalFilename ?? file.key ?? 'Attachment Preview';
    this.previewUrl = getImageUrl(file.url);
    this.safePreviewUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.previewUrl);
    this.previewType = this.getFileType(name);
    this.previewTitle = name;
    this.showPreviewModal = true;
    this.cdr.detectChanges();
  }
}
