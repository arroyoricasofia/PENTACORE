import { Title } from '@angular/platform-browser';
import { Component, effect, inject, input, OnInit, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { SelectModule } from 'primeng/select';
import { FormsModule } from '@angular/forms';
import { SelectButtonModule } from 'primeng/selectbutton';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { PopoverModule } from 'primeng/popover';
import { ActivatedRoute, Router } from '@angular/router';
import { InventoryFilterModal } from '../inventory-filter-modal/inventory-filter-modal';
import { AutoCompleteModule, AutoCompleteCompleteEvent } from 'primeng/autocomplete';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { MessageModule } from 'primeng/message';
import { SkeletonModule } from 'primeng/skeleton';
import { InventoryStore } from '../../store/inventory.store';
import { InventoryStatus } from '@pentacore/models';

interface FilterCategory {
  key?: string;
  label?: string;
}

@Component({
  selector: 'app-inventory-page',
  standalone: true,
  imports: [
    InputGroupModule,
    InputGroupAddonModule,
    ButtonModule,
    SelectModule,
    FormsModule,
    SelectButtonModule,
    TableModule,
    TagModule,
    PopoverModule,
    InventoryFilterModal,
    AutoCompleteModule,
    PaginatorModule,
    MessageModule,
    SkeletonModule,
    DatePipe,
  ],
  providers: [InventoryStore],
  templateUrl: './inventory-page.html',
  styleUrls: ['./inventory-page.scss'],
})
export class InventoryPage implements OnInit {
  private titleService = inject(Title);

  // ── Store ──────────────────────────────────────────────────────────────
  protected store = inject(InventoryStore);

  // ── URL query param inputs (withComponentInputBinding) ─────────────────
  query = input<string>('');
  warehouse_id = input<string | null>(null);
  status = input<InventoryStatus[]>([]);
  category_id = input<string | null>(null);
  sub_category_id = input<string | null>(null);
  page = input<number>(1);
  page_size = input<number>(10);

  // ── Injected services ─────────────────────────────────────────────────
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  constructor() {
    // Sync URL inputs → store whenever any of them change
    effect(() => {
      const q = this.query() ?? '';
      const warehouseId = this.warehouse_id() ?? null;
      const s = this.status() ?? [];
      const catId = this.category_id();
      const subCatId = this.sub_category_id();
      const p = this.page() ?? 1;
      const ps = this.page_size() ?? 10;

      const statusArray: InventoryStatus[] = Array.isArray(s) ? s : [];

      untracked(() => {
        this.store.patch({
          query: q,
          warehouseId: warehouseId,
          status: statusArray.length ? statusArray : null,
          category: catId ? Number(catId) : null,
          subCategory: subCatId ? Number(subCatId) : null,
          page: Number(p) || 1,
          pageSize: Number(ps) || 10,
        });

        this.inventorySearchQuery = q;
        this.selectedStatus =
          statusArray.length === 1 ? statusArray[0] : statusArray.length === 0 ? 'all' : null;
      });
    });
  }

  // ── Status select-button ───────────────────────────────────────────────
  get statusOptions() {
    const summary = this.store.summary();
    return [
      { label: 'All', value: 'all' },
      {
        label: `${summary?.needsFulfillment ?? 0} Needs Fulfillment`,
        value: InventoryStatus.NEEDS_FULFILLMENT,
        color: '#7c3aed',
      },
      {
        label: `${summary?.active ?? 0} In Stock`,
        value: InventoryStatus.IN_STOCK,
        color: '#22c55e',
      },
      {
        label: `${summary?.lowStock ?? 0} Low Stock`,
        value: InventoryStatus.LOW_STOCK,
        color: '#eab308',
      },
      {
        label: `${summary?.critical ?? 0} Critical`,
        value: InventoryStatus.CRITICAL,
        color: '#f97316',
      },
      {
        label: `${summary?.outOfStock ?? 0} Out of Stock`,
        value: InventoryStatus.OUT_OF_STOCK,
        color: '#ef4444',
      },
      {
        label: `${summary?.inactive ?? 0} Unavailable`,
        value: InventoryStatus.UNAVAILABLE,
        color: '#64748b',
      },
    ];
  }

  selectedStatus: string | null = 'all';

  // ── Search ─────────────────────────────────────────────────────────────
  inventorySearchQuery = '';
  inventorySearchSuggestions: string[] = [];

  // ── Filter modal ───────────────────────────────────────────────────────
  showFilterModal = false;

  ngOnInit(): void {
    this.titleService.setTitle('Inventory | Pentacore');
    this.store.load(this.store.loadParams);
  }

  // ── Navigation helpers ─────────────────────────────────────────────────
  applyFilters(overrides: Record<string, unknown> = {}): void {
    const currentParams = this.route.snapshot.queryParams;

    // When a quick-status is clicked, it clears the multi-statuses but preserves categories
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        query: this.inventorySearchQuery || null,
        category_id: currentParams['category_id'] || null,
        sub_category_id: currentParams['sub_category_id'] || null,
        status: this.selectedStatus && this.selectedStatus !== 'all' ? [this.selectedStatus] : null,
        page: 1,
        ...overrides,
      },
      queryParamsHandling: 'merge',
    });
  }

  onInventorySearch(event: AutoCompleteCompleteEvent): void {
    const q = event.query.toLowerCase();
    const items = this.store.items() as {
      variation?: {
        product?: { name?: string };
        sku?: string;
      };
    }[];

    this.inventorySearchSuggestions = [
      ...new Set(
        items
          .filter(
            i =>
              i.variation?.product?.name?.toLowerCase().includes(q) ||
              i.variation?.sku?.toLowerCase().includes(q)
          )
          .flatMap(i => [i.variation?.product?.name ?? '', i.variation?.sku ?? ''])
          .filter((s): s is string => Boolean(s))
      ),
    ];
  }

  applyInventorySearch(): void {
    this.applyFilters();
  }

  onInventorySearchClear(): void {
    this.inventorySearchQuery = '';
    this.applyFilters({ query: null });
  }

  onStatusChange(event: { value?: string }): void {
    if (event.value !== undefined) {
      this.applyFilters({ status: event.value !== 'all' ? [event.value] : null });
    }
  }

  onPageChange(event: PaginatorState): void {
    const newRows = event.rows ?? this.store.pageSize();
    const newPage =
      event.first !== undefined && event.rows ? Math.floor(event.first / event.rows) + 1 : 1;

    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { page: newPage, page_size: newRows },
      queryParamsHandling: 'merge',
    });
  }

  computeStatus(item: {
    isActive: boolean;
    good: number;
    semiDamaged: number;
    damaged: number;
    reserved: number;
    criticalLevel: number;
    lowStockLevel: number;
  }): InventoryStatus {
    if (!item.isActive) return InventoryStatus.UNAVAILABLE;
    const available = item.good + item.semiDamaged + item.damaged - item.reserved;
    if (available < 0) return InventoryStatus.NEEDS_FULFILLMENT;
    if (available === 0) return InventoryStatus.OUT_OF_STOCK;
    if (available <= item.criticalLevel) return InventoryStatus.CRITICAL;
    if (available <= item.lowStockLevel) return InventoryStatus.LOW_STOCK;
    return InventoryStatus.IN_STOCK;
  }

  getFulfillmentNeeded(item: {
    good: number;
    semiDamaged: number;
    damaged: number;
    reserved: number;
  }): number {
    const available = item.good + item.semiDamaged + item.damaged - item.reserved;
    return available < 0 ? Math.abs(available) : 0;
  }

  getStatusSeverity( status: string ): 'success' | 'danger' | 'warn' | 'secondary' | 'info' | 'contrast' {
    switch (status) {
      case InventoryStatus.NEEDS_FULFILLMENT:
        return 'info';
      case InventoryStatus.IN_STOCK:
        return 'success';
      case InventoryStatus.OUT_OF_STOCK:
        return 'danger';
      case InventoryStatus.LOW_STOCK:
        return 'warn';
      case InventoryStatus.CRITICAL:
        return 'warn';
      case InventoryStatus.UNAVAILABLE:
        return 'secondary';
      default:
        return 'info';
    }
  }

  getStatusStyle(status: string): Record<string, string> {
    const base = {
      fontSize: '0.75rem',
      padding: '0.35rem 0.75rem',
      borderRadius: '1rem',
      fontWeight: '500',
    };
    switch (status) {
      case InventoryStatus.NEEDS_FULFILLMENT:
        return { ...base, backgroundColor: '#ede9fe', color: '#5b21b6', border: 'none' };
      case InventoryStatus.IN_STOCK:
        return { ...base, backgroundColor: '#cbffde', color: '#15845d', border: 'none' };
      case InventoryStatus.OUT_OF_STOCK:
        return { ...base, backgroundColor: '#ffc4c4', color: '#b91c1c', border: 'none' };
      case InventoryStatus.LOW_STOCK:
        return { ...base, backgroundColor: '#fffc9e', color: '#a16207', border: 'none' };
      case InventoryStatus.CRITICAL:
        return { ...base, backgroundColor: '#fed7aa', color: '#9a3412', border: 'none' };
      case InventoryStatus.UNAVAILABLE:
        return { ...base, backgroundColor: '#d8d9dc', color: '#374151', border: 'none' };
      default:
        return base;
    }
  }

  onFilterApplied(filter: {
    category: FilterCategory | null;
    statuses: { key: string; name: string }[];
  }) {
    const categoryKey = filter.category?.key;
    const statusKeys = filter.statuses?.map(s => s.key).filter(Boolean) || [];

    let categoryId = null;
    let subCategoryId = null;

    if (categoryKey) {
      if (categoryKey.startsWith('cat_')) {
        categoryId = Number(categoryKey.replace('cat_', ''));
      } else if (categoryKey.startsWith('sub_')) {
        subCategoryId = Number(categoryKey.replace('sub_', ''));
      }
    }

    this.applyFilters({
      category_id: categoryId,
      sub_category_id: subCategoryId,
      status: statusKeys.length > 0 ? statusKeys : null,
    });
  }
}
