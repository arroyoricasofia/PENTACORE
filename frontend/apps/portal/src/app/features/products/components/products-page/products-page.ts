import { CommonModule, NgOptimizedImage } from '@angular/common';
import {
  Component,
  effect,
  inject,
  input,
  OnInit,
  untracked,
  ViewChild,
  signal,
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
import { AutoCompleteModule } from 'primeng/autocomplete';
import { AutoCompleteCompleteEvent } from 'primeng/autocomplete';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { ActivatedRoute } from '@angular/router';
import { TreeSelectModule } from 'primeng/treeselect';
import { Tooltip } from 'primeng/tooltip';
import { ProductsStore } from '../../store/products.store';
import { ProductStatus, Product, Variation } from '@pentacore/models';
import { CategoriesStore } from '../../../categories/categories/categories-store';
import { VariationApiService } from '../../services/variation-api';

@Component({
  selector: 'app-products-page',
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
    AutoCompleteModule,
    ToastModule,
    TreeSelectModule,
    MenuModule,
    Tooltip,
    NgOptimizedImage,
  ],
  providers: [ConfirmationService, MessageService, ProductsStore],
  templateUrl: './products-page.html',
  styleUrl: './products-page.scss',
})
export class ProductsPage implements OnInit {
  @ViewChild('actionMenu') actionMenu!: Menu;
  protected store = inject(ProductsStore);
  protected categoriesStore = inject(CategoriesStore);
  protected fallbackImage = 'https://placehold.co/64x64/e5e7eb/9ca3af?text=IMG';

  query = input<string>('');
  category = input<string | null>(null);
  sub_category = input<string | null>(null);
  status = input<ProductStatus[]>([]);
  page = input<number>(1);
  page_size = input<number>(10);

  constructor() {
    effect(() => {
      const q = this.query() ?? '';
      const cat = this.category() ?? null;
      const sub = this.sub_category() ?? null;
      const s = this.status() ?? [];
      const p = this.page() ?? 1;
      const ps = this.page_size() ?? 10; // ← must be outside untracked() to be tracked

      untracked(() => {
        this.store.setQuery(q);
        this.store.setCategory(cat);
        this.store.setSubCategory(sub);

        const statusArray: ProductStatus[] =
          Array.isArray(s) ? s : [];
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
          const parent = tree.find((c: TreeNode) => c.key === catSlug);

          if (parent) {
            const subNode = parent.children?.find((c: TreeNode) => c.key === subSlug);

            this.selectedCategory = subNode || null;
          }
        } else if (catSlug) {
          const parent = tree.find((c: TreeNode) => c.key === catSlug);
          this.selectedCategory = parent || null;
        } else {
          this.selectedCategory = null;
        }
      });
    });

    // Load products reactively — called inside the constructor (injection context)
    // so rxMethod can track the signal and re-run whenever apiParams changes.
    this.store.load(this.store.apiParams);
  }

  expandedProductIds = signal<Record<number, boolean>>({});
  productVariations = signal<Record<number, Variation[]>>({});
  loadingVariations = signal<Record<number, boolean>>({});

  menuItems: MenuItem[] = [];

  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private route = inject(ActivatedRoute);
  private variationApi = inject(VariationApiService);

  private router = inject(Router);
  searchQuery = '';
  searchSuggestions: string[] = [];

  selectedCategory: TreeNode | null = null;

  statusOptions = [
    { label: 'All', value: null },
    { label: 'Active', value: ProductStatus.AVAILABLE },
    { label: 'Unavailable', value: ProductStatus.UNAVAILABLE },
  ];

  selectedStatus: string | null = null;

  ngOnInit(): void {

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
    this.menuItems = [
      {
        label: 'Edit',
        icon: 'pi pi-pencil',
        command: () => this.onEditProduct(product),
      },
      {
        label: 'Delete',
        icon: 'pi pi-trash',
        styleClass: 'danger-item',
        command: () => this.onDeleteProduct(product),
      },
    ];
    this.actionMenu.toggle(event);
  }

  onCreateProduct(): void {
    console.log('Create Product clicked');
    this.router.navigate(['/product/create']);
  }

  onEditProduct(product: Product): void {
    this.router.navigate(['/product/create'], {
      queryParams: { id: product.id, mode: 'edit' },
    });
  }

  onViewDetails(product: Product): void {
    console.log('View details:', product.id);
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
      fontSize: '0.75rem',
      padding: '0.35rem 0.75rem',
      borderRadius: '1rem',
      fontWeight: '500',
      border: 'none',
    };

    switch (status) {
      case 'Active':
        return { ...baseStyle, backgroundColor: 'var(--p-green-50)', color: 'var(--p-green-100)' };
      case 'Inactive':
        return { ...baseStyle, backgroundColor: 'var(--p-grey-50)', color: 'var(--p-grey-700)' };
      default:
        return baseStyle;
    }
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

  onSearch(event: AutoCompleteCompleteEvent) {
    const query = event.query.toLowerCase();

    this.searchSuggestions = this.store
      .products()
      .filter((p: Product) => p.name.toLowerCase().includes(query))
      .map((p: Product) => p.name);
  }

  applyFilters(): void {
    let categorySlug: string | null = null;
    let subCategorySlug: string | null = null;

    if (this.selectedCategory) {
      const node = this.selectedCategory;
      if (node.leaf) {
        subCategorySlug = node.key as string;
        if (node.parent) {
          categorySlug = node.parent.key as string;
        } else {
          const parentNode = this.categoriesStore
            .tree()
            .find((c: TreeNode) => c.children?.some(child => child.key === node.key));
          categorySlug = (parentNode?.key as string) || null;
        }
      } else {
        categorySlug = node.key as string;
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

  getImageUrl(imageUrl: string | undefined): string {
    return imageUrl ?? this.fallbackImage;
  }
}
