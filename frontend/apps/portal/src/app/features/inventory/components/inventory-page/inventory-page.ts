import { Title } from '@angular/platform-browser';
import { Component, effect, inject, input, OnInit, untracked } from '@angular/core';
import { DatePipe, NgStyle } from '@angular/common';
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
import { DatePickerModule } from 'primeng/datepicker';
import { InventoryStore } from '../../store/inventory.store';
import { InventoryStatus, ProductType, PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';

interface FilterCategory {
  key?: string;
  label?: string;
}

interface InventoryRow {
  isActive: boolean;
  good: number;
  semiDamaged: number;
  damaged: number;
  reserved: number;
  criticalLevel: number;
  lowStockLevel: number;
  variation?: { product?: { type?: string | null } | null } | null;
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
    SelectModule,
    InventoryFilterModal,
    AutoCompleteModule,
    PaginatorModule,
    MessageModule,
    SkeletonModule,
    DatePickerModule,
    DatePipe,
    NgStyle,
  ],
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
  movement_type = input<ProductType | null>(null);
  date = input<string | null>(null);
  page = input<number>(1);
  page_size = input<number>(10);

  readonly ProductType = ProductType;

  // ── Injected services ─────────────────────────────────────────────────
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;

  constructor() {
    // Sync URL inputs → store whenever any of them change
    effect(() => {
      const q = this.query() ?? '';
      const s = this.status() ?? [];
      const catId = this.category_id();
      const subCatId = this.sub_category_id();
      const movementType = this.movement_type() ?? null;
      const d = this.date() ?? null;
      const p = this.page() ?? 1;
      const ps = this.page_size() ?? 10;

      const statusArray: InventoryStatus[] = Array.isArray(s) ? s : [];

      untracked(() => {
        this.store.patch({
          query: q,
          // null → backend will default to active-only; explicit statuses pass through unchanged
          status: statusArray.length ? statusArray : null,
          type: movementType,
          category: catId ? Number(catId) : null,
          subCategory: subCatId ? Number(subCatId) : null,
          date: d ? new Date(d) : null,
          page: Number(p) || 1,
          pageSize: Number(ps) || 10,
        });

        this.inventorySearchQuery = q;
        this.selectedMovementType = movementType;
        this.selectedDate = d ? new Date(d) : null;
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
        label: `${summary?.inStock ?? 0} In Stock`,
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
        label: `${summary?.slowMoving ?? 0} Slow Moving`,
        value: InventoryStatus.SLOW_MOVING,
        color: '#d97706',
      },
      {
        label: `${summary?.inactive ?? 0} Unavailable`,
        value: InventoryStatus.UNAVAILABLE,
        color: '#64748b',
      },
    ];
  }

  selectedStatus: string | null = 'all';
  selectedMovementType: ProductType | null = null;
  selectedDate: Date | null = null;
  today: Date = new Date();

  readonly typeOptions = [
    { label: 'All Types', value: null },
    { label: 'Fast Moving', value: ProductType.FAST, icon: 'pi pi-bolt' },
    { label: 'Slow Moving', value: ProductType.SLOW, icon: 'pi pi-clock' },
  ];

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

    // Format date specifically as YYYY-MM-DD to avoid timezone offset issues in URL
    let dateStr = null;
    if (this.selectedDate) {
      const offset = this.selectedDate.getTimezoneOffset();
      const localDate = new Date(this.selectedDate.getTime() - offset * 60 * 1000);
      dateStr = localDate.toISOString().split('T')[0];
    }

    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        query: this.inventorySearchQuery || null,
        category_id: currentParams['category_id'] || null,
        sub_category_id: currentParams['sub_category_id'] || null,
        status: this.selectedStatus && this.selectedStatus !== 'all' ? [this.selectedStatus] : null,
        movement_type: this.selectedMovementType || null,
        date: dateStr,
        page: 1,
        ...overrides,
      },
      queryParamsHandling: 'merge',
    });
  }

  onDateChange(event: Date | null): void {
    this.selectedDate = event;
    this.applyFilters();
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

  displayItems(): InventoryRow[] {
    const items = this.store.items() as InventoryRow[];
    if (!this.selectedStatus || this.selectedStatus === 'all') {
      return items;
    }

    return items.filter(item => this.computeStatus(item) === this.selectedStatus);
  }

  computeStatus(item: {
    isActive: boolean;
    good: number;
    semiDamaged: number;
    damaged: number;
    reserved: number;
    criticalLevel: number;
    lowStockLevel: number;
    variation?: { product?: { type?: string | null } | null } | null;
  }): InventoryStatus {
    if (!item.isActive) return InventoryStatus.UNAVAILABLE;
    const available = item.good + item.semiDamaged + item.damaged - item.reserved;
    // Needs Fulfillment is global — any product type backordered
    if (available < 0) return InventoryStatus.NEEDS_FULFILLMENT;
    // Slow Moving items are exempt from stock-level alerts if stock >= 0
    if (item.variation?.product?.type === ProductType.SLOW) return InventoryStatus.SLOW_MOVING;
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

  getStatusSeverity(
    status: string
  ): 'success' | 'danger' | 'warn' | 'secondary' | 'info' | 'contrast' {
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
      case InventoryStatus.SLOW_MOVING:
        return 'contrast';
      case InventoryStatus.UNAVAILABLE:
        return 'secondary';
      default:
        return 'info';
    }
  }

  getStatusStyle(status: string): Record<string, string> {
    const base = {
      border: 'none',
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
      case InventoryStatus.SLOW_MOVING:
        return {
          ...base,
          backgroundColor: 'var(--p-orange-50)',
          color: 'var(--p-orange-900)',
          border: 'none',
        };
      case InventoryStatus.UNAVAILABLE:
        return { ...base, backgroundColor: '#d8d9dc', color: '#374151', border: 'none' };
      default:
        return base;
    }
  }

  getStatusLabel(status: InventoryStatus): string {
    switch (status) {
      case InventoryStatus.NEEDS_FULFILLMENT:
        return 'Needs Fulfillment';
      case InventoryStatus.OUT_OF_STOCK:
        return 'Out of Stock';
      case InventoryStatus.LOW_STOCK:
        return 'Low Stock';
      case InventoryStatus.SLOW_MOVING:
        return 'Slow Moving';
      case InventoryStatus.UNAVAILABLE:
        return 'Unavailable';
      case InventoryStatus.IN_STOCK:
        return 'In Stock';
      case InventoryStatus.CRITICAL:
      default:
        return 'Critical';
    }
  }

  getTypeStyle(type: ProductType | string | null | undefined): Record<string, string> {
    const base = {
      border: 'none',
    };
    return type === ProductType.SLOW
      ? { ...base, backgroundColor: 'var(--p-orange-50)', color: 'var(--p-orange-900)' }
      : { ...base, backgroundColor: 'var(--p-blue-50)', color: 'var(--p-blue-900)' };
  }

  getTypeIcon(type: ProductType | string | null | undefined): string {
    return type === ProductType.SLOW ? 'pi pi-clock' : 'pi pi-bolt';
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
