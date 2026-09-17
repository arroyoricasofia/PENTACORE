import { Component, inject, OnDestroy, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TableModule, TableLazyLoadEvent } from 'primeng/table';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { MessageModule } from 'primeng/message';
import { TooltipModule } from 'primeng/tooltip';
import { MultiSelectModule } from 'primeng/multiselect';
import { CustomerOrdersApiService, CategoryItemSummary } from '../../services/customer-orders-api';
import { AccountsApiService } from '../../../accounts/services/accounts-api';
import { CategoriesApiService } from '../../../categories/services/categories-api';
import { AuthService } from '../../../../core/services/auth-service';
import {
  CustomerOrder,
  PermissionAction,
  CustomerOrderStatus,
  Category,
  SubCategory,
  Variation,
  Attribute,
} from '@pentacore/models';
import { CustomerOrderIndexRequestRaw } from '@pentacore/validators';
import { Subject, Subscription } from 'rxjs';
import { debounceTime } from 'rxjs/operators';

@Component({
  selector: 'app-orders-agents-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    TableModule,
    IconFieldModule,
    InputIconModule,
    InputTextModule,
    SelectModule,
    TagModule,
    MessageModule,
    TooltipModule,
    MultiSelectModule,
  ],
  templateUrl: './orders-agents-page.html',
  styleUrl: './orders-agents-page.scss',
})
export class OrdersAgentsPage implements OnInit, OnDestroy {
  private customerOrdersApi = inject(CustomerOrdersApiService);
  private accountsApi = inject(AccountsApiService);
  public authService = inject(AuthService);
  private router = inject(Router);

  PermissionAction = PermissionAction;

  orders = signal<CustomerOrder[]>([]);
  totalRecords = signal(0);
  loading = signal(false);
  error = signal<string | null>(null);
  itemSummary = signal<CategoryItemSummary[]>([]);

  selectedAgentId = signal<string>('');
  searchValue = signal<string>('');
  page = signal(1);
  pageSize = signal(20);

  agentOptions = signal<{ label: string; value: string }[]>([
    { label: 'All Agents', value: '' },
    { label: 'Office Account', value: 'office' },
  ]);

  selectedCategoryId = signal<number | null>(null);
  selectedSubCategoryId = signal<number | null>(null);
  selectedVariationValues: string[] = [];

  categories = signal<Category[]>([]);
  subCategories = signal<SubCategory[]>([]);
  variations = signal<Variation[]>([]);
  categoryAttributes = signal<Attribute[]>([]);

  categoryOptions = computed(() => [
    { label: 'All Categories', value: null as number | null },
    ...this.categories().map((c: Category) => ({ label: c.name, value: c.id })),
  ]);

  subCategoryOptions = computed(() => [
    { label: 'All Subcategories', value: null as number | null },
    ...this.subCategories().map((sc: SubCategory) => ({ label: sc.name, value: sc.id })),
  ]);

  private readonly UNGROUPED_KEY = -1;

  variationOptionGroups = computed(() => {
    const catId = this.selectedCategoryId();
    if (catId === null) {
      return [] as { label: string; items: { label: string; value: string }[] }[];
    }

    const categoryAttrs = this.categoryAttributes();
    const groupMap = new Map<
      number,
      { label: string; items: { label: string; value: string }[]; seen: Set<string> }
    >();

    for (const attr of categoryAttrs) {
      groupMap.set(attr.id, { label: attr.name, items: [], seen: new Set() });
    }

    for (const v of this.variations()) {
      if (v.attributeValues && v.attributeValues.length > 0) {
        for (const av of v.attributeValues) {
          const attrId = av.attributeId ?? this.UNGROUPED_KEY;
          if (!groupMap.has(attrId)) {
            const attrName = categoryAttrs.find(a => a.id === attrId)?.name ?? 'Other';
            groupMap.set(attrId, { label: attrName, items: [], seen: new Set() });
          }
          const group = groupMap.get(attrId)!;
          if (!group.seen.has(av.value)) {
            group.seen.add(av.value);
            group.items.push({ label: av.value, value: `${attrId}::${av.value}` });
          }
        }
      } else {
        const label = v.name || (v.sku ? `${v.sku}` : `Variation #${v.id}`);
        if (!groupMap.has(this.UNGROUPED_KEY)) {
          groupMap.set(this.UNGROUPED_KEY, { label: 'Other', items: [], seen: new Set() });
        }
        const group = groupMap.get(this.UNGROUPED_KEY)!;
        if (!group.seen.has(label)) {
          group.seen.add(label);
          group.items.push({ label, value: `${this.UNGROUPED_KEY}::${label}` });
        }
      }
    }

    return Array.from(groupMap.values())
      .filter(g => g.items.length > 0)
      .map(g => ({ label: g.label, items: g.items }));
  });

  private rawOrders = signal<CustomerOrder[]>([]);
  private rawItemSummary = signal<CategoryItemSummary[]>([]);
  private categoryDetailsCache = new Map<number, Category>();
  private variationCache = new Map<string, Variation[]>();
  private variationLoadSub?: Subscription;
  private variationLoadKey: string | null = null;

  overallQuantitySold = computed(() =>
    this.itemSummary().reduce((sum, item) => sum + (item.totalQuantitySold || 0), 0)
  );

  overallRevenue = computed(() =>
    this.itemSummary().reduce((sum, item) => sum + (item.totalRevenue || 0), 0)
  );

  private categoriesApi = inject(CategoriesApiService);

  private searchSubject = new Subject<void>();
  private searchSub?: Subscription;

  ngOnInit(): void {
    this.loadAgentOptions();
    this.loadCategories();
    this.loadOrders();

    this.searchSub = this.searchSubject.pipe(debounceTime(300)).subscribe(() => {
      this.onSearch();
    });
  }

  ngOnDestroy(): void {
    this.searchSub?.unsubscribe();
    this.variationLoadSub?.unsubscribe();
  }

  onSearchInput(): void {
    this.searchSubject.next();
  }

  onSearchClear(): void {
    this.searchValue.set('');
    this.onSearch();
  }

  loadCategories(): void {
    this.categoriesApi.getAll().subscribe({
      next: cats => this.categories.set(cats || []),
      error: err => console.error('Failed to load categories', err),
    });
  }

  private updateVariationsForSelection(): void {
    const catId = this.selectedCategoryId();
    const subCatId = this.selectedSubCategoryId();

    if (catId === null) {
      this.variationLoadSub?.unsubscribe();
      this.variationLoadKey = null;
      this.variations.set([]);
      return;
    }

    const cacheKey = `${catId}:${subCatId ?? 'all'}`;

    const cached = this.variationCache.get(cacheKey);
    if (cached) {
      this.variations.set(this.mergeWithOrderVariations(cached, catId, subCatId));
      return;
    }

    if (this.variationLoadKey === cacheKey) {
      return;
    }

    this.variationLoadSub?.unsubscribe();
    this.variationLoadKey = cacheKey;

    this.variationLoadSub = this.categoriesApi.getVariations(catId, subCatId).subscribe({
      next: variations => {
        if (this.selectedCategoryId() !== catId || this.selectedSubCategoryId() !== subCatId) {
          if (this.variationLoadKey === cacheKey) {
            this.variationLoadKey = null;
          }
          return;
        }
        const productVariations = variations || [];
        this.variationCache.set(cacheKey, productVariations);
        this.variations.set(this.mergeWithOrderVariations(productVariations, catId, subCatId));
        if (this.variationLoadKey === cacheKey) {
          this.variationLoadKey = null;
        }
      },
      error: err => {
        console.error('Failed to load products for category variations', err);
        this.variations.set(this.getOrderVariationsForSelection(catId, subCatId));
        if (this.variationLoadKey === cacheKey) {
          this.variationLoadKey = null;
        }
      },
    });
  }

  private mergeWithOrderVariations(
    productVariations: Variation[],
    catId: number,
    subCatId: number | null
  ): Variation[] {
    const varMap = new Map<number, Variation>();
    for (const variation of productVariations) {
      varMap.set(variation.id, variation);
    }
    for (const variation of this.getOrderVariationsForSelection(catId, subCatId)) {
      if (!varMap.has(variation.id)) {
        varMap.set(variation.id, variation);
      }
    }
    return Array.from(varMap.values());
  }

  private getOrderVariationsForSelection(catId: number, subCatId: number | null): Variation[] {
    const varMap = new Map<number, Variation>();
    for (const order of this.rawOrders()) {
      if (!order.items) continue;
      for (const item of order.items) {
        const v = item.variation;
        if (!v) continue;
        const itemCatId = v.product?.categoryId;
        const itemSubCatId = v.product?.subCategoryId;

        if (itemCatId === catId && (subCatId === null || itemSubCatId === subCatId)) {
          if (!varMap.has(v.id)) {
            varMap.set(v.id, v);
          }
        }
      }
    }
    return Array.from(varMap.values());
  }

  onCategoryChange(categoryId: number | null): void {
    this.selectedCategoryId.set(categoryId);
    this.selectedSubCategoryId.set(null);
    this.selectedVariationValues = [];
    this.subCategories.set([]);
    this.variations.set([]);
    this.categoryAttributes.set([]);

    if (categoryId !== null) {
      const category = this.categories().find((c: Category) => c.id === categoryId);
      this.subCategories.set(category?.subCategories || []);

      const cachedCategory = this.categoryDetailsCache.get(categoryId);
      if (cachedCategory) {
        this.categoryAttributes.set(cachedCategory.attributes || []);
      } else {
        this.categoriesApi.get(categoryId).subscribe({
          next: cat => {
            if (this.selectedCategoryId() !== categoryId) {
              return;
            }
            this.categoryDetailsCache.set(categoryId, cat);
            this.categoryAttributes.set(cat.attributes || []);
            this.subCategories.set(cat.subCategories || category?.subCategories || []);
          },
          error: err => console.error('Failed to load category details', err),
        });
      }
    }

    this.updateVariationsForSelection();
    this.applyClientFilters();
  }

  onSubCategoryChange(subCategoryId: number | null): void {
    this.selectedSubCategoryId.set(subCategoryId);
    this.selectedVariationValues = [];

    this.updateVariationsForSelection();
    this.applyClientFilters();
  }

  onVariationValuesChange(values: string[]): void {
    this.selectedVariationValues = values;
    this.applyClientFilters();
  }

  private applyClientFilters(): void {
    const catId = this.selectedCategoryId();
    const subCatId = this.selectedSubCategoryId();
    const selectedValues = this.selectedVariationValues;

    if (catId === null && subCatId === null && selectedValues.length === 0) {
      this.orders.set(this.rawOrders());
      this.itemSummary.set(this.rawItemSummary());
      this.totalRecords.set(this.rawOrders().length);
      return;
    }

    const selectedByAttr = new Map<string, Set<string>>();
    for (const entry of selectedValues) {
      const [attrId, value] = entry.split('::');
      if (!selectedByAttr.has(attrId)) {
        selectedByAttr.set(attrId, new Set());
      }
      selectedByAttr.get(attrId)!.add(value);
    }

    const filtered = this.rawOrders().filter(order => {
      if (!order.items || order.items.length === 0) return false;
      return order.items.some(item => {
        const itemVar = item.variation;
        const itemCatId = itemVar?.product?.categoryId;
        const itemSubCatId = itemVar?.product?.subCategoryId;

        if (subCatId !== null && itemSubCatId !== subCatId) return false;
        if (catId !== null && itemCatId !== catId) return false;

        if (selectedByAttr.size > 0) {
          if (!itemVar) return false;

          const itemAttrValues = new Map<string, string>();
          if (itemVar.attributeValues && itemVar.attributeValues.length > 0) {
            for (const av of itemVar.attributeValues) {
              itemAttrValues.set(String(av.attributeId ?? -1), av.value);
            }
          } else {
            const label =
              itemVar.name || (itemVar.sku ? `${itemVar.sku}` : `Variation #${itemVar.id}`);
            itemAttrValues.set('-1', label);
          }

          for (const [attrId, allowedValues] of selectedByAttr.entries()) {
            const itemValue = itemAttrValues.get(attrId);
            if (!itemValue || !allowedValues.has(itemValue)) {
              return false;
            }
          }
        }

        return true;
      });
    });

    this.orders.set(filtered);
    this.totalRecords.set(filtered.length);

    if (catId !== null) {
      const catName = this.categories().find((c: Category) => c.id === catId)?.name;
      this.itemSummary.set(
        this.rawItemSummary().filter(
          s => s.categoryId === catId || (catName && s.categoryName === catName)
        )
      );
    } else {
      this.itemSummary.set(this.rawItemSummary());
    }
  }

  loadAgentOptions(): void {
    this.accountsApi.getNames().subscribe({
      next: users => {
        const mapped = users.map(u => ({
          label: `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email,
          value: u.id,
        }));
        this.agentOptions.set([
          { label: 'All Agents', value: '' },
          { label: 'Office Account', value: 'office' },
          ...mapped,
        ]);
      },
      error: err => console.error('Failed to load agent names', err),
    });
  }

  loadOrders(): void {
    this.loading.set(true);
    this.error.set(null);

    const params: CustomerOrderIndexRequestRaw = {
      page: this.page(),
      getItems: true,
    };
    if (this.selectedAgentId()) {
      params.agentId = this.selectedAgentId();
    }
    if (this.searchValue().trim()) {
      params.search = this.searchValue().trim();
    }

    this.customerOrdersApi.getAll(params).subscribe({
      next: res => {
        const data = res.data || [];
        const summary = res.itemSummary || [];
        this.rawOrders.set(data);
        this.rawItemSummary.set(summary);
        this.updateVariationsForSelection();
        this.applyClientFilters();
        this.loading.set(false);
      },
      error: err => {
        console.error('[OrdersAgentsPage] load error:', err);
        this.error.set(err.error?.message || err.message || 'Failed to load agent orders');
        this.loading.set(false);
      },
    });
  }

  onAgentChange(agentId: string): void {
    this.selectedAgentId.set(agentId);
    this.page.set(1);
    this.loadOrders();
  }

  onSearch(): void {
    this.page.set(1);
    this.loadOrders();
  }

  onPageChange(event: TableLazyLoadEvent): void {
    const newPage =
      event.first !== undefined && event.rows ? Math.floor(event.first / event.rows) + 1 : 1;
    this.page.set(newPage);
    this.loadOrders();
  }

  onViewOrder(orderId: string): void {
    this.router.navigate(['/orders', orderId]);
  }

  getAgentDisplayName(order: CustomerOrder): string {
    if (order.agent) {
      const name = `${order.agent.firstName || ''} ${order.agent.lastName || ''}`.trim();
      return name || 'Office';
    }
    return 'Office';
  }

  getStatusSeverity(order: CustomerOrder): string {
    const status = order.status;
    switch (status) {
      case CustomerOrderStatus.COMPLETED:
      case CustomerOrderStatus.DELIVERED:
        return 'success';
      case CustomerOrderStatus.CANCELLED:
      case CustomerOrderStatus.FAILED_TRANSIT:
        return 'danger';
      case CustomerOrderStatus.AWAITING_STOCK:
      case CustomerOrderStatus.PENDING_PAYMENT:
        return 'warning';
      default:
        return 'info';
    }
  }
}
