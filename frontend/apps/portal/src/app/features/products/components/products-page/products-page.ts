import { Title } from '@angular/platform-browser';
import { CommonModule, NgOptimizedImage } from '@angular/common';
import {
  Component,
  effect,
  inject,
  input,
  OnInit,
  OnDestroy,
  untracked,
  ViewChild,
  signal,
  ChangeDetectorRef,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ConfirmationService, MenuItem, TreeNode } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputTextModule } from 'primeng/inputtext';
import { Menu, MenuModule } from 'primeng/menu';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { ActivatedRoute } from '@angular/router';
import { TreeSelectModule } from 'primeng/treeselect';
import { Tooltip } from 'primeng/tooltip';
import { Subject, Subscription } from 'rxjs';
import { debounceTime } from 'rxjs/operators';
import { ProductsStore } from '../../store/products.store';
import {
  ProductStatus,
  Product,
  Variation,
  ProductType,
  PermissionAction,
  WarehousePrice,
} from '@pentacore/models';

/** Minimal warehouse shape compatible with both accessContext.warehouses and the full Warehouse DTO */
interface WarehouseRef { id: string; name: string; isDefault?: boolean; isActive?: boolean; }
import { CategoriesStore } from '../../../categories/categories/categories-store';
import { VariationApiService } from '../../services/variation-api';
import { getImageUrl } from '../../../../core/services/get-image-url';
import { AuthService } from '../../../../core/services/auth-service';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-products-page',
  standalone: true,
  imports: [
    ButtonModule,
    InputGroupModule,
    InputGroupAddonModule,
    CommonModule,
    SelectModule,
    TagModule,
    FormsModule,
    InputTextModule,
    ConfirmDialogModule,
    PaginatorModule,
    ToastModule,
    TreeSelectModule,
    MenuModule,
    Tooltip,
    NgOptimizedImage,
  ],
  providers: [MessageService, ProductsStore],
  templateUrl: './products-page.html',
  styleUrl: './products-page.scss',
})
export class ProductsPage implements OnInit, OnDestroy {
  private titleService = inject(Title);

  @ViewChild('actionMenu') actionMenu!: Menu;
  protected store = inject(ProductsStore);
  protected categoriesStore = inject(CategoriesStore);
  protected authService = inject(AuthService);
  private warehouseApi = inject(WarehouseApiService);
  private cdr = inject(ChangeDetectorRef);
  protected fallbackImage = 'https://placehold.co/64x64/e5e7eb/9ca3af?text=IMG';

  defaultWarehouse: WarehouseRef | null = null;

  getDefaultWarehousePrice(variation: Variation | null): number {
    if (!variation) return 0;
    if (this.defaultWarehouse) {
      const customPrice = variation.prices?.find((p: WarehousePrice) => p.warehouseId === this.defaultWarehouse?.id);
      if (customPrice) {
        return customPrice.price;
      }
    }
    return variation.srp ?? 0;
  }

  readonly PermissionAction = PermissionAction;

  query = input<string>('');
  category = input<string | null>(null);
  sub_category = input<string | null>(null);
  status = input<ProductStatus[] | ProductStatus | string | null>([]);
  page = input<number>(1);
  page_size = input<number>(10);

  readonly getImageUrl = getImageUrl;
  readonly ProductType = ProductType;

  constructor() {
    effect(() => {
      const q = this.query() ?? '';
      const cat = this.category() ?? null;
      const sub = this.sub_category() ?? null;
      const s = this.status();
      const p = this.page() ?? 1;
      const ps = this.page_size() ?? 10; // ← must be outside untracked() to be tracked

      untracked(() => {
        this.store.setQuery(q);
        this.store.setCategory(cat);
        this.store.setSubCategory(sub);

        let statusArray: ProductStatus[] = [];
        if (Array.isArray(s)) {
          statusArray = s as ProductStatus[];
        } else if (s && typeof s === 'string' && (s as string).trim().length > 0) {
          statusArray = [s as ProductStatus];
        }
        this.store.setStatus(statusArray);

        this.store.setPageSize(Number(ps) || 10);
        this.store.setPage(Number(p) || 1);

        this.searchQuery = q;
        this.selectedStatus = statusArray.length > 0 ? statusArray[0] : null;
      });
    });

    // 2. Sync selectedCategory UI with the URL if it exists
    effect(() => {
      const catSlug = this.category();
      const subSlug = this.sub_category();
      const tree = this.categoriesStore.tree();

      untracked(() => {
        if (subSlug) {
          const parent = tree.find(c => c.data?.slug === catSlug);
          if (parent) {
            const subNode = parent.children?.find(c => c.data?.slug === subSlug);
            this.selectedCategory = subNode || null;
          }
        } else if (catSlug) {
          const parent = tree.find(c => c.data?.slug === catSlug);
          this.selectedCategory = parent || null;
        } else {
          this.selectedCategory = null;
        }
      });
    });
  }

  expandedProductIds = signal<Record<number, boolean>>({});
  productVariations = signal<Record<number, Variation[]>>({});
  loadingVariations = signal<Record<number, boolean>>({});

  menuItems: MenuItem[] = [];

  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private route = inject(ActivatedRoute);
  private variationApi = inject(VariationApiService);
  protected readonly brandThemeService = inject(BrandThemeService);

  private router = inject(Router);
  searchQuery = '';
  private searchSubject = new Subject<void>();
  private searchSub?: Subscription;

  selectedCategory: TreeNode | null = null;

  statusOptions = [
    { label: 'All', value: null },
    { label: 'Active', value: ProductStatus.AVAILABLE },
    { label: 'Unavailable', value: ProductStatus.UNAVAILABLE },
    { label: 'Needs Attention', value: ProductStatus.NEEDS_ATTENTION },
  ];

  selectedStatus: string | null = null;

  isVariationUnpriced(variation: Variation | null | undefined): boolean {
    if (!variation) return true;
    const hasSrp = (variation.srp ?? 0) > 0;
    const hasWarehousePrice = variation.prices?.some((p: WarehousePrice) => (p.price ?? 0) > 0) ?? false;
    return !hasSrp && !hasWarehousePrice;
  }

  needsAttention(product: Product): boolean {
    if (product.hasUnpricedVariations !== undefined && product.hasUnpricedVariations !== null) {
      return !!product.hasUnpricedVariations;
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

  ngOnInit(): void {
    this.titleService.setTitle(`Products | ${this.brandThemeService.companyName()}`);
    this.store.load(this.store.apiParams);
    this.loadDefaultWarehouse();

    this.searchSub = this.searchSubject.pipe(debounceTime(300)).subscribe(() => {
      this.applyFilters();
    });

    const toast = this.route.snapshot.queryParamMap.get('toast');
    if (toast === 'created') {
      setTimeout(() => {
        this.messageService.add({
          severity: 'success',
          summary: 'Product Created',
          detail: 'The product has been created successfully.',
          life: 4000,
        });
      }, 300);
      this.router.navigate([], { replaceUrl: true });
    }
  }

  ngOnDestroy(): void {
    this.searchSub?.unsubscribe();
  }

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

  toggleVariants(product: Product): void {
    const productId = product.id as number;
    const isExpanded = this.expandedProductIds()[productId];

    if (isExpanded) {
      // Collapse
      this.expandedProductIds.update(map => ({ ...map, [productId]: false }));
    } else {
      // Expand
      this.expandedProductIds.update(map => ({ ...map, [productId]: true }));

      // Fetch if not already fetched
      if (!this.productVariations()[productId]) {
        // Set loading state
        this.loadingVariations.update(map => ({ ...map, [productId]: true }));

        this.variationApi.getAll(productId).subscribe({
          next: variations => {
            this.productVariations.update(map => ({ ...map, [productId]: variations }));
            this.loadingVariations.update(map => ({ ...map, [productId]: false }));
          },
          error: err => {
            console.error('Failed to load variations', err);
            this.loadingVariations.update(map => ({ ...map, [productId]: false }));
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Failed to load variations',
            });
          },
        });
      }
    }
  }

  openActionMenu(event: MouseEvent, product: Product): void {
    const items: MenuItem[] = [];

    if (this.authService.hasPermission(PermissionAction.PRODUCT_UPDATE)) {
      items.push({
        label: 'Edit',
        icon: 'pi pi-pencil',
        command: () => this.onEditProduct(product),
      });
    }

    if (this.authService.hasPermission(PermissionAction.PRODUCT_DELETE)) {
      items.push({
        label: 'Delete',
        icon: 'pi pi-trash',
        styleClass: 'danger-item',
        command: () => this.onDeleteProduct(product),
      });
    }

    this.menuItems = items;
    this.actionMenu.toggle(event);
  }

  onCreateProduct(): void {
    this.router.navigate(['/product/create']);
  }

  onEditProduct(product: Product): void {
    this.router.navigate(['/product/create'], {
      queryParams: { id: product.id, mode: 'edit' },
    });
  }

  onViewDetails(product: Product): void {
    this.router.navigate([`/product/${product.slug}/details`], { queryParams: { id: product.id } });
  }

  onDeleteProduct(product: Product): void {
    this.confirmationService.confirm({
      message: `Are you sure you want to delete <strong>${product.name}</strong>? This action cannot be undone.`,
      header: 'Delete Product',
      icon: 'pi pi-trash',
      acceptLabel: 'Yes, delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.store.removeProduct(product.id);
        this.store.load(this.store.apiParams);
      },
    });
  }

  formatPrice(price: number | null | undefined): string {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
      minimumFractionDigits: 2,
    }).format(price ?? 0);
  }

  getStatusStyle(status: string): Record<string, string> {
    const baseStyle = {
      fontSize: '0.725rem',
      padding: '0.25rem 0.75rem',
      borderRadius: '1rem',
      fontWeight: '600',
      border: 'none',
    };

    switch (status) {
      case 'Active':
        return { ...baseStyle, backgroundColor: 'var(--p-green-50)', color: 'var(--p-green-900)' };
      case 'Inactive':
        return { ...baseStyle, backgroundColor: 'var(--p-grey-50)', color: 'var(--p-grey-900)' };
      default:
        return baseStyle;
    }
  }

  getStatusIcon(status: string): string {
    return status === 'Active' ? 'pi pi-check-circle' : 'pi pi-times-circle';
  }

  getTypeStyle(type: ProductType | string | null | undefined): Record<string, string> {
    const base = {
      fontSize: '0.725rem',
      padding: '0.25rem 0.75rem',
      borderRadius: '1rem',
      fontWeight: '600',
      border: 'none',
    };
    return type === ProductType.FAST || !type
      ? { ...base, backgroundColor: 'var(--p-blue-50)', color: 'var(--p-blue-900)' }
      : { ...base, backgroundColor: 'var(--p-orange-50)', color: 'var(--p-orange-900)' };
  }

  getTypeIcon(type: ProductType | string | null | undefined): string {
    return type === ProductType.SLOW ? 'pi pi-clock' : 'pi pi-bolt';
  }

  onPageChange(event: PaginatorState): void {
    const newPage = event.page != null ? event.page + 1 : 1;
    const newRows = event.rows ?? this.store.pageSize();
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { page: newPage, page_size: newRows },
      queryParamsHandling: 'merge',
    });
  }

  onSearchInput(): void {
    this.searchSubject.next();
  }

  applyFilters(): void {
    let categorySlug: string | null = null;
    let subCategorySlug: string | null = null;

    if (this.selectedCategory) {
      const node = this.selectedCategory;
      const isSubCategory = String(node.key).startsWith('sub_');

      if (isSubCategory) {
        subCategorySlug = node.data?.slug ?? null;

        const parentNode = this.categoriesStore
          .tree()
          .find((c: TreeNode) => c.children?.some(child => child.key === node.key));

        categorySlug = parentNode?.data?.slug ?? null;
      } else {
        categorySlug = node.data?.slug ?? null;
      }
    }

    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        query: this.searchQuery || null,
        category: categorySlug || null,
        sub_category: subCategorySlug || null,
        status: this.selectedStatus || null,
        page: 1,
      },
      queryParamsHandling: 'merge',
    });
  }

  onSearchClear() {
    this.searchQuery = '';
    this.applyFilters();
  }

  onImageError(event: ErrorEvent) {
    (event.target as HTMLImageElement).src = this.fallbackImage;
  }
}
