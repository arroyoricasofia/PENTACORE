import { Title } from '@angular/platform-browser';
import { Component, computed, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'primeng/tooltip';
import { SelectModule } from 'primeng/select';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ConfirmationService, MenuItem } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { Menu, MenuModule } from 'primeng/menu';
import { ProductDetailStore } from '../../store/product-detail.store';
import {
  Product,
  Variation,
  Attribute,
  SubCategory,
  ProductType,
  PermissionAction,
  WarehousePrice,
} from '@pentacore/models';

/** Minimal warehouse shape compatible with both accessContext.warehouses and the full Warehouse DTO */
interface WarehouseRef { id: string; name: string; isDefault?: boolean; isActive?: boolean; }
import { getImageUrl } from '../../../../core/services/get-image-url';
import { AuthService } from '../../../../core/services/auth-service';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

interface VariantEditDraft {
  // attributeId → selected AttributeValue id
  attrValues: Record<number, number>;
}

@Component({
  selector: 'app-product-details-page',
  imports: [
    CommonModule,
    ButtonModule,
    TagModule,
    TableModule,
    TooltipModule,
    SelectModule,
    FormsModule,
    InputTextModule,
    ConfirmDialogModule,
    MenuModule,
  ],
  providers: [],
  templateUrl: './product-details-page.html',
  styleUrl: './product-details-page.scss',
})
export class ProductDetailsPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);

  ngOnInit(): void {
    this.titleService.setTitle(`Product Details | ${this.brandThemeService.companyName()}`);
    this.loadDefaultWarehouse();
  }

  store = inject(ProductDetailStore);
  location = inject(Location);
  private confirmationService = inject(ConfirmationService);
  protected authService = inject(AuthService);
  private warehouseApi = inject(WarehouseApiService);
  private cdr = inject(ChangeDetectorRef);

  defaultWarehouse: WarehouseRef | null = null;

  loadDefaultWarehouse(): void {
    const cached = this.authService.currentUser()?.accessContext?.warehouses;
    if (cached && cached.length > 0) {
      this.defaultWarehouse = cached[0];
      const allowed = this.authService.allowedWarehouseIds();
      const allowedId = allowed && allowed.length > 0 ? allowed[0] : null;
      if (allowedId) {
        const match = cached.find(w => w.id === allowedId);
        if (match) {
          this.defaultWarehouse = match;
        }
      }
      this.cdr.markForCheck();
      return;
    }

    const hasFullAccess = this.authService.hasPermission(PermissionAction.WAREHOUSE_READ);
    const warehouses$ = hasFullAccess
      ? this.warehouseApi.getAll({ isActive: true })
      : this.warehouseApi.getMyWarehouses();

    warehouses$.subscribe({
      next: (res) => {
        const filtered = res.filter(w => w.isActive);
        const allowed = this.authService.allowedWarehouseIds();
        const allowedId = allowed && allowed.length > 0 ? allowed[0] : null;
        if (allowedId) {
          const match = filtered.find(w => w.id === allowedId);
          if (match) {
            this.defaultWarehouse = match;
            this.cdr.markForCheck();
            return;
          }
        }
        if (filtered.length > 0) {
          this.defaultWarehouse = filtered[0];
          this.cdr.markForCheck();
        }
      },
      error: (err) => {
        console.error('Failed to load warehouses', err);
      }
    });
  }

  getDefaultWarehousePrice(variation: Variation | null): number | null {
    if (!variation || !this.defaultWarehouse) return null;
    const customPrice = variation.prices?.find((p: WarehousePrice) => p.warehouseId === this.defaultWarehouse?.id);
    return customPrice ? customPrice.price : null;
  }

  readonly PermissionAction = PermissionAction;

  readonly getImageUrl = getImageUrl;

  // ── Edit product basic info ──────────────────────────────────────────────
  isEditingProduct = false;
  productEditDraft: { name: string; subCategoryId: number | null; type: ProductType } = {
    name: '',
    subCategoryId: null,
    type: ProductType.FAST,
  };
  private productEditOriginal: { name: string; subCategoryId: number | null; type: ProductType } = {
    name: '',
    subCategoryId: null,
    type: ProductType.FAST,
  };
  productEditSaving = false;

  readonly productTypeOptions = [
    { label: 'Fast Moving', value: ProductType.FAST },
    { label: 'Slow Moving', value: ProductType.SLOW },
  ];

  // ── Edit existing variation ──────────────────────────────────────────────
  editingVariationId: number | null = null;
  editDraft: VariantEditDraft = { attrValues: {} };
  private originalAttrValues: Record<number, number> = {};

  // ── Add new variation ────────────────────────────────────────────────────
  isAddingVariation = false;
  addDraft: Record<number, number | undefined> = {};
  addSaving = false;

  // Pre-built option lists keyed by attributeId
  readonly attrOptionsMap = computed(() => {
    const product = this.store.productInfo();
    const opts: Record<number, { label: string; value: number }[]> = {};
    if (!product) return opts;

    for (const attr of product.category?.attributes ?? []) {
      opts[Number(attr.id)] = (attr.values ?? []).map(v => ({
        label: v.value,
        value: Number(v.id),
      }));
    }
    return opts;
  });

  get categoryAttributes(): Attribute[] {
    return this.store.productInfo()?.category?.attributes ?? [];
  }

  get subCategoryOptions(): { label: string; value: number }[] {
    return (this.store.productInfo()?.category?.subCategories ?? []).map((sc: SubCategory) => ({
      label: sc.name,
      value: sc.id,
    }));
  }

  // ── Product edit methods ──────────────────────────────────────────────────
  onEdit(): void {
    const product = this.store.productInfo();
    if (!product) return;
    this.productEditOriginal = {
      name: product.name,
      subCategoryId: product.subCategoryId ?? null,
      type: product.type ?? ProductType.FAST,
    };
    this.productEditDraft = { ...this.productEditOriginal };
    this.isEditingProduct = true;
  }

  cancelProductEdit(): void {
    this.isEditingProduct = false;
    this.productEditDraft = { name: '', subCategoryId: null, type: ProductType.FAST };
    this.productEditOriginal = { name: '', subCategoryId: null, type: ProductType.FAST };
    this.productEditSaving = false;
  }

  isProductEditDirty(): boolean {
    return (
      this.productEditDraft.name.trim() !== this.productEditOriginal.name ||
      this.productEditDraft.subCategoryId !== this.productEditOriginal.subCategoryId ||
      this.productEditDraft.type !== this.productEditOriginal.type
    );
  }

  saveProductEdit(): void {
    if (!this.isProductEditDirty() || this.productEditSaving) return;

    const dto: { name?: string; subCategoryId?: number | null; type?: ProductType } = {};
    if (this.productEditDraft.name.trim() !== this.productEditOriginal.name) {
      dto.name = this.productEditDraft.name.trim();
    }
    if (this.productEditDraft.subCategoryId !== this.productEditOriginal.subCategoryId) {
      dto.subCategoryId = this.productEditDraft.subCategoryId;
    }
    if (this.productEditDraft.type !== this.productEditOriginal.type) {
      dto.type = this.productEditDraft.type;
    }

    const originalSlug = this.store.productInfo()?.slug;
    this.productEditSaving = true;
    this.store.updateBasicInfo(dto).subscribe({
      next: updatedProduct => {
        this.cancelProductEdit();
        if (updatedProduct.slug && updatedProduct.slug !== originalSlug) {
          this.location.replaceState(`/products/${updatedProduct.slug}/details`);
        }
      },
      error: err => {
        console.error('Failed to update product basic info', err);
        this.productEditSaving = false;
      },
    });
  }

  // ── Edit methods ─────────────────────────────────────────────────────────
  startEdit(variant: Variation): void {
    this.editingVariationId = variant.id;
    const attrValues: Record<number, number> = {};
    for (const av of variant.attributeValues ?? []) {
      attrValues[Number(av.attributeId)] = Number(av.id);
    }
    this.originalAttrValues = { ...attrValues };
    this.editDraft = { attrValues: { ...attrValues } };
  }

  isDirty(): boolean {
    const draft = this.editDraft.attrValues;
    for (const key of Object.keys(this.originalAttrValues)) {
      if (draft[+key] !== this.originalAttrValues[+key]) return true;
    }
    return false;
  }

  cancelEdit(): void {
    this.editingVariationId = null;
    this.editDraft = { attrValues: {} };
    this.originalAttrValues = {};
  }

  isDeletingVariation = false;

  // ── Variation Menu ────────────────────────────────────────────────────────
  activeVariationForMenu: Variation | null = null;
  variationMenuOptions: MenuItem[] = [];

  openVariationMenu(event: Event, menu: Menu, variant: Variation): void {
    this.activeVariationForMenu = variant;

    const items: MenuItem[] = [];
    if (this.authService.hasPermission(PermissionAction.PRODUCT_UPDATE)) {
      items.push({
        label: 'Edit',
        icon: 'pi pi-pencil',
        command: () => {
          if (this.activeVariationForMenu) {
            this.startEdit(this.activeVariationForMenu);
          }
        },
      });
    }

    if (this.authService.hasPermission(PermissionAction.PRODUCT_DELETE)) {
      items.push({
        label: 'Delete',
        icon: 'pi pi-trash',
        command: () => {
          if (this.activeVariationForMenu) {
            this.deleteVariation(this.activeVariationForMenu);
          }
        },
      });
    }

    this.variationMenuOptions = items;
    menu.toggle(event);
  }

  deleteVariation(variant: Variation): void {
    if (this.isDeletingVariation) return;

    this.confirmationService.confirm({
      message: `Are you sure you want to delete variation ${variant.sku}? This action cannot be undone.`,
      header: 'Confirm Deletion',
      icon: 'pi pi-exclamation-triangle',
      acceptButtonStyleClass: 'p-button-danger p-button-text',
      rejectButtonStyleClass: 'p-button-text p-button-secondary',
      acceptIcon: 'none',
      rejectIcon: 'none',
      accept: () => {
        this.isDeletingVariation = true;
        this.store.deleteVariation(variant.id).subscribe({
          next: () => {
            this.isDeletingVariation = false;
          },
          error: (err: unknown) => {
            console.error('Failed to delete variation:', err);
            this.isDeletingVariation = false;
          },
        });
      },
    });
  }

  saveEdit(variant: Variation): void {
    if (!this.isDirty()) return;

    const attributeValueIds = Object.values(this.editDraft.attrValues);

    this.store.updateVariationAttributes(variant.id, attributeValueIds).subscribe({
      next: () => {
        this.editingVariationId = null;
        this.editDraft = { attrValues: {} };
        this.originalAttrValues = {};
      },
      error: err => {
        console.error('Failed to update variation attributes', err);
      },
    });
  }

  isEditing(variant: Variation): boolean {
    return this.editingVariationId === variant.id;
  }

  // ── Add methods ──────────────────────────────────────────────────────────
  onAddVariation(): void {
    this.isAddingVariation = true;
    this.addDraft = {};
  }

  cancelAdd(): void {
    this.isAddingVariation = false;
    this.addDraft = {};
    this.addSaving = false;
  }

  isAddComplete(): boolean {
    return this.categoryAttributes.every(attr => this.addDraft[Number(attr.id)] != null);
  }

  isAddDuplicate(): boolean {
    if (!this.isAddComplete()) return false;
    const draft = this.addDraft;
    const attrs = this.categoryAttributes;
    return (this.store.productInfo()?.variations ?? []).some(v => {
      const avs = v.attributeValues ?? [];
      return (
        avs.length === attrs.length &&
        avs.every(av => draft[Number(av.attributeId)] === Number(av.id))
      );
    });
  }

  saveAdd(): void {
    if (!this.isAddComplete() || this.isAddDuplicate() || this.addSaving) return;

    const attributeValueIds = this.categoryAttributes.map(
      attr => this.addDraft[Number(attr.id)] as number
    );

    this.addSaving = true;
    this.store.createVariation(attributeValueIds).subscribe({
      next: () => {
        this.isAddingVariation = false;
        this.addDraft = {};
        this.addSaving = false;
      },
      error: err => {
        console.error('Failed to create variation', err);
        this.addSaving = false;
      },
    });
  }

  // ── Helpers ──────────────────────────────────────────────────────────────
  getVariantImageUrl(variant: Variation): string {
    const fallback = 'https://placehold.co/48x48/e5e7eb/9ca3af?text=IMG';
    if (variant.image?.url) return variant.image.url;
    if (variant.imageId == null) return fallback;
    const product = this.store.productInfo();
    const found = (product?.images ?? []).find(img => img.id === variant.imageId);
    return found?.url ?? fallback;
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
      ? { ...base, backgroundColor: 'var(--p-green-50)', color: 'var(--p-green-900)' }
      : { ...base, backgroundColor: 'var(--p-grey-50)', color: 'var(--p-grey-900)' };
  }

  getTypeStyle(type: ProductType | string | null | undefined): Record<string, string> {
    const base = {
      fontSize: '0.725rem',
      padding: '0.25rem 0.75rem',
      borderRadius: '1rem',
      fontWeight: '600',
      border: 'none',
    };
    return type === ProductType.FAST
      ? { ...base, backgroundColor: 'var(--p-blue-50)', color: 'var(--p-blue-900)' }
      : { ...base, backgroundColor: 'var(--p-orange-50)', color: 'var(--p-orange-900)' };
  }

  isVariationUnpriced(variation: Variation | null | undefined): boolean {
    if (!variation) return true;
    const hasSrp = (variation.srp ?? 0) > 0;
    const hasWarehousePrice = variation.prices?.some((p: WarehousePrice) => (p.price ?? 0) > 0) ?? false;
    return !hasSrp && !hasWarehousePrice;
  }

  needsAttention(product: Product | null | undefined): boolean {
    if (!product) return false;
    if (product.hasUnpricedVariations !== undefined && product.hasUnpricedVariations !== null) {
      return !!product.hasUnpricedVariations;
    }
    if (product.variations?.length) {
      return product.variations.some(v => this.isVariationUnpriced(v));
    }
    return this.isVariationUnpriced(product.defaultVariation);
  }

  getNeedsAttentionStyle(): Record<string, string> {
    return {
      backgroundColor: 'var(--p-amber-50, #fef3c7)',
      color: 'var(--p-amber-900, #92400e)',
      border: '1px solid var(--p-amber-300, #fcd34d)',
      fontSize: '0.725rem',
      fontWeight: '600',
      padding: '0.25rem 0.75rem',
      borderRadius: '1rem',
    };
  }
}
