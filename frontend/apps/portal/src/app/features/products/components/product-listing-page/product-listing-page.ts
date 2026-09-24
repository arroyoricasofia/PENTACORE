import { Title } from '@angular/platform-browser';
import { Component, inject, effect, ChangeDetectorRef, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'primeng/tooltip';
import { InputNumberModule } from 'primeng/inputnumber';
import { EditorModule } from 'primeng/editor';
import { DialogModule } from 'primeng/dialog';
import { FormsModule } from '@angular/forms';
import { ConfirmationService, MessageService, MenuItem } from 'primeng/api';
import { MenuModule } from 'primeng/menu';
import { CheckboxModule } from 'primeng/checkbox';
import { InputTextModule } from 'primeng/inputtext';
import { ReturnPolicyListModal } from '../../../categories/components/return-policy-list-modal/return-policy-list-modal';
import { ReturnPolicyApiService } from '../../../categories/services/return-policy-api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { ProductDetailStore } from '../../store/product-detail.store';
import { Variation, ReturnPolicy, PermissionAction, WarehousePrice } from '@pentacore/models';

/** Minimal warehouse shape compatible with both accessContext.warehouses and the full Warehouse DTO */
interface WarehouseRef { id: string; name: string; isDefault?: boolean; isActive?: boolean; }
import { ViewChild, ElementRef } from '@angular/core';
import { getImageUrl } from '../../../../core/services/get-image-url';
import { AuthService } from '../../../../core/services/auth-service';
import { SelectModule } from 'primeng/select';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { VariationApiService } from '../../services/variation-api';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import { isImageFile } from '../../../../shared/utils/file-validation';

interface PriceEdit {
  price: number | null;
  srp: number | null;
}

@Component({
  selector: 'app-product-listing-page',
  imports: [
    CommonModule,
    ButtonModule,
    TagModule,
    TableModule,
    TooltipModule,
    InputNumberModule,
    EditorModule,
    DialogModule,
    ConfirmDialogModule,
    ToastModule,
    FormsModule,
    InputTextModule,
    MenuModule,
    CheckboxModule,
    ReturnPolicyListModal,
    SelectModule,
  ],
  providers: [MessageService],
  templateUrl: './product-listing-page.html',
  styleUrl: './product-listing-page.scss',
})
export class ProductListingPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);

  ngOnInit(): void {
    this.titleService.setTitle(`Product Listing | ${this.brandThemeService.companyName()}`);
    this.loadWarehouses();
  }

  loadWarehouses(): void {
    const cached = this.authService.currentUser()?.accessContext?.warehouses;
    if (cached && cached.length > 0) {
      this.warehouses = cached.map(w => ({ ...w, isActive: true }));
      this.setSelectedWarehouse();
      return;
    }

    const hasFullAccess = this.authService.hasPermission(PermissionAction.WAREHOUSE_READ);
    const warehouses$ = hasFullAccess
      ? this.warehouseApi.getAll()
      : this.warehouseApi.getMyWarehouses();

    warehouses$.subscribe({
      next: (res) => {
        this.warehouses = res.filter(w => w.isActive);
        this.setSelectedWarehouse();
      },
      error: (err) => {
        console.error('Failed to load warehouses', err);
      }
    });
  }

  private setSelectedWarehouse(): void {
    // 1. Prefer the warehouse marked as default
    const defaultWarehouse = this.warehouses.find(w => w.isDefault);
    if (defaultWarehouse) {
      this.selectedWarehouse = defaultWarehouse;
      this.cdr.markForCheck();
      return;
    }

    // 2. Fall back to the first warehouse in the user's allowed scope
    const allowed = this.authService.allowedWarehouseIds();
    const allowedId = allowed && allowed.length > 0 ? allowed[0] : null;
    if (allowedId) {
      const match = this.warehouses.find(w => w.id === allowedId);
      if (match) {
        this.selectedWarehouse = match;
        this.cdr.markForCheck();
        return;
      }
    }

    // 3. Fall back to the first available warehouse
    if (!this.selectedWarehouse && this.warehouses.length > 0) {
      this.selectedWarehouse = this.warehouses[0];
    }
    this.cdr.markForCheck();
  }

  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private cdr = inject(ChangeDetectorRef);
  private messageService = inject(MessageService);
  private returnPolicyApi = inject(ReturnPolicyApiService);
  store = inject(ProductDetailStore);
  protected authService = inject(AuthService);
  private warehouseApi = inject(WarehouseApiService);
  private variationApi = inject(VariationApiService);

  warehouses: WarehouseRef[] = [];
  selectedWarehouse: WarehouseRef | null = null;

  editingLeftVariationId: number | null = null;
  editLeftDraft = { srp: null as number | null };
  editLeftSaving = false;

  editingWarehousePriceId: number | null = null;
  warehousePriceDraft: number | null = null;
  warehousePriceSaving = false;

  readonly PermissionAction = PermissionAction;

  readonly getImageUrl = getImageUrl;

  selectedImageIndex = 0;

  editingVariationId: number | null = null;

  // Staged edits for the row currently being edited
  editDraft: PriceEdit = { price: null, srp: null };
  editSaving = false;

  // Description editing state
  isEditingDescription = false;
  descriptionDraft = '';
  descriptionSaving = false;
  isDescriptionExpanded = false;
  needsExpansion = false;

  // Increment editing state
  isEditingIncrement = false;
  incrementDraft: number | null = null;
  applyToCategoryAndProducts = false;
  incrementSaving = false;

  // Image Uploading State
  imageUploading = false;
  settingDefaultImage = false;
  imageDeleting = false;

  settingDefaultVariation = false;

  // Variation Image Assignment State
  showVariationImageDialog = false;
  selectedVariantForImage: Variation | null = null;
  settingVariationImage = false;

  @ViewChild('descContent', { static: false }) descContent!: ElementRef<HTMLDivElement>;
  @ViewChild('fileInput', { static: false }) fileInput!: ElementRef<HTMLInputElement>;

  constructor() {
    // Re-measure description height whenever the product finishes loading
    effect(() => {
      const product = this.store.productInfo();
      const loading = this.store.loading();

      if (!loading && product) {
        // Wait for the DOM to render the description content before measuring
        setTimeout(() => this.measureDescriptionHeight());
      }
    });
  }

  private measureDescriptionHeight(): void {
    if (!this.descContent) return;
    const isOverflowing = this.descContent.nativeElement.scrollHeight > 80;
    if (this.needsExpansion !== isOverflowing) {
      this.needsExpansion = isOverflowing;
      this.cdr.markForCheck();
    }
  }

  startLeftEdit(variant: Variation): void {
    this.editingLeftVariationId = variant.id;
    this.editLeftDraft = {
      srp: variant.srp ?? null,
    };
  }

  cancelLeftEdit(): void {
    this.editingLeftVariationId = null;
    this.editLeftDraft = { srp: null };
  }

  saveLeftEdit(variant: Variation): void {
    if (this.editLeftSaving) return;

    const dto: { srp?: number } = {};
    if (this.editLeftDraft.srp !== variant.srp) {
      dto.srp = this.editLeftDraft.srp ?? undefined;
    }

    if (Object.keys(dto).length === 0) {
      this.cancelLeftEdit();
      return;
    }

    this.editLeftSaving = true;
    this.store.setVariationPrice(variant.id, dto).subscribe({
      next: () => {
        this.editingLeftVariationId = null;
        this.editLeftDraft = { srp: null };
        this.editLeftSaving = false;
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Suggested retail price updated.',
        });
      },
      error: (err: unknown) => {
        console.error('Failed to set variation SRP', err);
        this.editLeftSaving = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to update suggested retail price.',
        });
      },
    });
  }

  isLeftEditing(variant: Variation): boolean {
    return this.editingLeftVariationId === variant.id;
  }

  isLeftDirty(variant: Variation): boolean {
    return this.editLeftDraft.srp !== variant.srp;
  }

  getWarehousePriceDisplay(variant: Variation): number | null {
    const wh = this.selectedWarehouse;
    if (!wh) return null;
    const customPriceObj = variant.prices?.find((p: WarehousePrice) => p.warehouseId === (wh as WarehouseRef).id);
    return customPriceObj ? customPriceObj.price : null;
  }

  startWarehousePriceEdit(variant: Variation): void {
    this.editingWarehousePriceId = variant.id;
    const currentPrice = this.getWarehousePriceDisplay(variant);
    this.warehousePriceDraft = currentPrice !== null ? currentPrice : (variant.srp ?? 0);
  }

  cancelWarehousePriceEdit(): void {
    this.editingWarehousePriceId = null;
    this.warehousePriceDraft = null;
  }

  saveWarehousePriceEdit(variant: Variation): void {
    const wh = this.selectedWarehouse;
    if (!wh || this.warehousePriceDraft === null || this.warehousePriceSaving) return;

    const newPrice = this.warehousePriceDraft;
    this.warehousePriceSaving = true;
    this.variationApi.updateWarehousePrice(wh.id, variant.id, newPrice).subscribe({
      next: () => {
        this.editingWarehousePriceId = null;
        this.warehousePriceDraft = null;
        this.warehousePriceSaving = false;
        // Patch local state without reloading
        this.store.updateVariationWarehousePrice(variant.id, wh.id, newPrice);
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Warehouse price updated successfully.',
        });
      },
      error: (err) => {
        console.error('Failed to update warehouse price', err);
        this.warehousePriceSaving = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to update warehouse price.',
        });
      }
    });
  }

  isRightEditing(variant: Variation): boolean {
    return this.editingWarehousePriceId === variant.id;
  }

  isRightDirty(variant: Variation): boolean {
    const currentPrice = this.getWarehousePriceDisplay(variant);
    return this.warehousePriceDraft !== currentPrice;
  }

  triggerFileInput(): void {
    if (this.imageUploading) return;
    const product = this.store.productInfo();
    if (product && (product.images?.length ?? 0) >= 8) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Image Limit',
        detail: 'Maximum 8 images allowed per product.',
      });
      return;
    }
    this.fileInput.nativeElement.click();
  }

  onFileSelected(event: Event): void {
    const product = this.store.productInfo();
    if (product && (product.images?.length ?? 0) >= 8) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Limit Reached',
        detail: 'A product can have a maximum of 8 images.',
      });
      return;
    }

    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const file = input.files[0];

    // Validate file type and size
    if (!isImageFile(file)) {
      this.messageService.add({
        severity: 'error',
        summary: 'Invalid File',
        detail: 'Please select a valid image file (JPG, PNG, WebP).',
      });
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      // 15MB
      this.messageService.add({
        severity: 'error',
        summary: 'File Too Large',
        detail: 'Image size should not exceed 15MB.',
      });
      return;
    }

    this.imageUploading = true;
    this.cdr.markForCheck();
    this.store.uploadImage(file).subscribe({
      next: () => {
        this.imageUploading = false;
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Product image uploaded successfully.',
        });
        // reset input so same file can be uploaded again if deleted
        this.fileInput.nativeElement.value = '';
        this.cdr.markForCheck();
      },
      error: (err: unknown) => {
        console.error('Failed to upload image', err);
        this.imageUploading = false;
        const errObj = err as {
          error?: {
            message?: string;
            errors?: { message?: string }[] | string;
          };
        };
        const errorMessage =
          errObj?.error?.message ||
          (Array.isArray(errObj?.error?.errors)
            ? errObj.error.errors[0]?.message
            : typeof errObj?.error?.errors === 'string'
              ? errObj.error.errors
              : null) ||
          (err instanceof Error ? err.message : null) ||
          'Failed to upload product image.';

        this.messageService.add({
          severity: 'error',
          summary: 'Upload Failed',
          detail: errorMessage,
        });
        this.fileInput.nativeElement.value = '';
        this.cdr.markForCheck();
      },
    });
  }

  setAsDefaultImage(imageId: string): void {
    if (this.settingDefaultImage) return;
    this.settingDefaultImage = true;

    this.store.setDefaultImage(imageId).subscribe({
      next: () => {
        this.settingDefaultImage = false;
      },
      error: (err: unknown) => {
        console.error('Failed to set default image', err);
        this.settingDefaultImage = false;
      },
    });
  }

  deleteSelectedImage(imageId: string): void {
    if (this.imageDeleting) return;

    this.confirmationService.confirm({
      message:
        'Are you sure you want to delete this image? Variations using this image will have their images removed.',
      header: 'Confirm Deletion',
      icon: 'pi pi-exclamation-triangle',
      acceptButtonStyleClass: 'p-button-danger p-button-text',
      rejectButtonStyleClass: 'p-button-text p-button-secondary',
      acceptIcon: 'none',
      rejectIcon: 'none',
      accept: () => {
        this.imageDeleting = true;

        this.store.deleteImage(imageId).subscribe({
          next: () => {
            this.imageDeleting = false;
            // If we deleted the image we were viewing, reset to the first image (or 0 if none remain)
            const product = this.store.productInfo();
            if (product?.images && product.images.length > 0) {
              this.selectedImageIndex = Math.min(
                this.selectedImageIndex,
                product.images.length - 1
              );
            } else {
              this.selectedImageIndex = 0;
            }
          },
          error: (err: unknown) => {
            console.error('Failed to delete image', err);
            this.imageDeleting = false;
          },
        });
      },
    });
  }

  openImageSelector(variant: Variation): void {
    this.selectedVariantForImage = variant;
    this.showVariationImageDialog = true;
  }

  closeImageSelector(): void {
    this.showVariationImageDialog = false;
    this.selectedVariantForImage = null;
  }

  assignImageToVariant(imageId: string): void {
    if (this.settingVariationImage || !this.selectedVariantForImage) return;
    this.settingVariationImage = true;

    this.store.setVariationImage(this.selectedVariantForImage.id, imageId).subscribe({
      next: () => {
        this.settingVariationImage = false;
        this.closeImageSelector();
      },
      error: (err: unknown) => {
        console.error('Failed to assign image to variation', err);
        this.settingVariationImage = false;
      },
    });
  }

  removeImageFromVariant(): void {
    if (this.settingVariationImage || !this.selectedVariantForImage) return;
    this.settingVariationImage = true;

    this.store.removeVariationImage(this.selectedVariantForImage.id).subscribe({
      next: () => {
        this.settingVariationImage = false;
        this.closeImageSelector();
      },
      error: (err: unknown) => {
        console.error('Failed to remove image from variation', err);
        this.settingVariationImage = false;
      },
    });
  }

  getVariantImageUrl(variant: Variation): string {
    const fallback = 'https://placehold.co/48x48/e5e7eb/9ca3af?text=IMG';
    if (variant.image?.url) return this.getImageUrl(variant.image.url);
    if (variant.imageId == null) return fallback;
    const product = this.store.productInfo();
    const found = (product?.images ?? []).find(img => img.id === variant.imageId);
    return found ? this.getImageUrl(found.url) : fallback;
  }

  setAsDefaultVariation(variationId: number): void {
    if (this.settingDefaultVariation) return;

    this.confirmationService.confirm({
      message: 'Are you sure you want to set this variation as the default for the product?',
      header: 'Confirm Default Variation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: 'p-button-primary p-button-text',
      rejectButtonStyleClass: 'p-button-text p-button-secondary',
      acceptIcon: 'none',
      rejectIcon: 'none',
      accept: () => {
        this.settingDefaultVariation = true;
        this.store.setDefaultVariation(variationId).subscribe({
          next: () => {
            this.settingDefaultVariation = false;
          },
          error: (err: unknown) => {
            console.error('Failed to set default variation', err);
            this.settingDefaultVariation = false;
          },
        });
      },
    });
  }

  startEditDescription(): void {
    const product = this.store.productInfo();
    if (!product) return;
    this.descriptionDraft = product.description || '';
    this.isEditingDescription = true;
  }

  cancelEditDescription(): void {
    this.isEditingDescription = false;
    this.descriptionDraft = '';
    this.descriptionSaving = false;
    // Re-measure now that the read-only view is back in the DOM
    setTimeout(() => this.measureDescriptionHeight());
  }

  saveDescription(): void {
    const product = this.store.productInfo();
    if (!product || this.descriptionSaving) return;

    if (this.descriptionDraft === (product.description || '')) {
      this.cancelEditDescription();
      return;
    }

    this.descriptionSaving = true;
    this.store.updateDescription(this.descriptionDraft).subscribe({
      next: () => {
        this.cancelEditDescription();
      },
      error: (err: unknown) => {
        console.error('Failed to update product description', err);
        this.descriptionSaving = false;
      },
    });
  }

  // ─── Increment Editing Actions ────────────────────────────────────────────
  startEditIncrement(): void {
    const product = this.store.productInfo();
    if (!product) return;
    this.incrementDraft = product.increment ?? 1;
    this.applyToCategoryAndProducts = false;
    this.isEditingIncrement = true;
  }

  cancelEditIncrement(): void {
    this.isEditingIncrement = false;
    this.incrementDraft = null;
    this.applyToCategoryAndProducts = false;
    this.incrementSaving = false;
  }

  saveIncrement(): void {
    const product = this.store.productInfo();
    if (!product || this.incrementSaving) return;
    if (this.incrementDraft === null || this.incrementDraft < 1) return;

    if (this.incrementDraft === (product.increment ?? 1) && !this.applyToCategoryAndProducts) {
      this.cancelEditIncrement();
      return;
    }

    this.incrementSaving = true;
    this.store
      .updateIncrement({
        increment: this.incrementDraft,
        applyToCategoryAndProducts: this.applyToCategoryAndProducts,
      })
      .subscribe({
        next: () => {
          this.cancelEditIncrement();
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Purchase constraints updated.',
          });
        },
        error: (err: unknown) => {
          console.error('Failed to update increment', err);
          this.incrementSaving = false;
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to update constraints.',
          });
        },
      });
  }

  // onChangeAssociated(): void {
  //   const product = this.store.productInfo();
  //   if (!product) return;
  //   this.router.navigate(['/product/create'], {
  //     queryParams: { id: product.id, mode: 'edit_associated' },
  //   });
  // }

  onUploadImage(): void {
    // TODO: wire up file upload / image API
  }

  formatPrice(price: number | null | undefined): string {
    if (price == null) return '—';
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
      minimumFractionDigits: 2,
    }).format(price);
  }

  getStatusStyle(status: string | null | undefined): Record<string, string> {
    const base = {
      fontSize: '0.75rem',
      padding: '0.25rem 0.75rem',
      borderRadius: '1rem',
      fontWeight: '500',
      border: 'none',
    };
    return status === 'Active'
      ? { ...base, backgroundColor: 'var(--p-green-50)', color: 'var(--p-green-100)' }
      : { ...base, backgroundColor: 'var(--p-grey-50)', color: 'var(--p-grey-700)' };
  }

  // ─── Return Policy State & Actions ────────────────────────────────────────

  returnPolicyMode: 'view' | 'edit' | 'create' = 'view';
  draftPolicyName = '';
  draftPolicyContent = '';
  showReturnPolicyDialog = false;
  returnPolicies: ReturnPolicy[] = [];
  loadingReturnPolicies = false;

  loadReturnPolicies(): void {
    this.loadingReturnPolicies = true;
    this.returnPolicyApi.getAll().subscribe({
      next: (policies: ReturnPolicy[]) => {
        this.returnPolicies = policies;
        this.loadingReturnPolicies = false;
        this.cdr.markForCheck();
      },
      error: (err: unknown) => {
        console.error('Failed to load return policies', err);
        this.loadingReturnPolicies = false;
        this.cdr.markForCheck();
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load return policies',
        });
      },
    });
  }

  openReturnPolicyDialog(): void {
    this.showReturnPolicyDialog = true;
    this.loadReturnPolicies();
    this.cdr.markForCheck();
  }

  onPolicySelected(policy: ReturnPolicy): void {
    const product = this.store.productInfo();
    if (!product) return;
    this.store.updateReturnPolicy({ returnPolicyId: policy.id }).subscribe({
      next: () => {
        this.store.load(product.id);
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Return policy assigned.',
        });
      },
      error: (err: unknown) => {
        console.error(err);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to assign return policy',
        });
      },
    });
  }

  returnPolicyMenu: MenuItem[] = [
    {
      label: 'Edit',
      icon: 'pi pi-pencil',
      command: () => this.startEditPolicy(),
    },
    {
      label: 'Clear',
      icon: 'pi pi-times',
      styleClass: 'menu-danger',
      command: () => this.clearSelectedPolicy(),
    },
  ];

  clearSelectedPolicy(): void {
    const product = this.store.productInfo();
    if (!product) return;
    this.confirmationService.confirm({
      message: 'Are you sure you want to clear the return policy for this product?',
      header: 'Clear Policy',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.store.updateReturnPolicy({ returnPolicyId: null }).subscribe({
          next: () => {
            this.returnPolicyMode = 'view';
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Return policy cleared',
            });
            this.cdr.detectChanges();
          },
          error: (err: unknown) => {
            console.error(err);
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Failed to clear return policy',
            });
            this.cdr.detectChanges();
          },
        });
      },
    });
  }

  startCreatePolicy(): void {
    this.returnPolicyMode = 'create';
    this.draftPolicyName = '';
    this.draftPolicyContent = '';
  }

  startEditPolicy(): void {
    const product = this.store.productInfo();
    if (!product?.returnPolicy) return;
    this.returnPolicyMode = 'edit';
    this.draftPolicyName = product.returnPolicy.name;
    this.draftPolicyContent = product.returnPolicy.content;
  }

  cancelPolicyEdit(): void {
    this.returnPolicyMode = 'view';
    this.draftPolicyName = '';
    this.draftPolicyContent = '';
  }

  savePolicy(): void {
    const product = this.store.productInfo();
    if (!product || !product.id) return;

    const name = this.draftPolicyName.trim();
    const content = this.draftPolicyContent.trim();

    if (!name || !content) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation',
        detail: 'Policy name and content are required.',
      });
      return;
    }

    if (this.returnPolicyMode === 'create') {
      this.store
        .updateReturnPolicy({
          returnPolicy: { name, content },
        })
        .subscribe({
          next: () => {
            this.store.load(product.id);
            this.returnPolicyMode = 'view';
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'New return policy created and assigned.',
            });
            this.loadReturnPolicies();
            this.cdr.detectChanges();
          },
          error: (err: unknown) => {
            console.error(err);
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Failed to create return policy.',
            });
            this.cdr.detectChanges();
          },
        });
    } else if (this.returnPolicyMode === 'edit') {
      if (!product.returnPolicy) return;
      this.returnPolicyApi.update(product.returnPolicy.id, { name, content }).subscribe({
        next: () => {
          this.store.load(product.id);
          this.returnPolicyMode = 'view';
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Return policy updated.',
          });
          this.cdr.detectChanges();
        },
        error: (err: unknown) => {
          console.error(err);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to update return policy.',
          });
          this.cdr.detectChanges();
        },
      });
    }
  }
}
