import { Title } from '@angular/platform-browser';
import {
  ChangeDetectorRef,
  Component,
  effect,
  inject,
  input,
  untracked,
  ViewChild,
  OnInit,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { TableModule } from 'primeng/table';
import { InputNumberModule } from 'primeng/inputnumber';
import { Popover, PopoverModule } from 'primeng/popover';
import { AutoCompleteModule, AutoCompleteCompleteEvent } from 'primeng/autocomplete';
import { ActivatedRoute, Router } from '@angular/router';
import { InventoryStore } from '../../store/inventory.store';
import { CategoriesStore } from '../../../categories/categories/categories-store';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { Inventory, InventoryStatus, PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import { TagModule } from 'primeng/tag';
import { InventoryFilterModal } from '../inventory-filter-modal/inventory-filter-modal';
import { ToastModule } from 'primeng/toast';
import { MessageModule } from 'primeng/message';
import { SkeletonModule } from 'primeng/skeleton';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';

interface FilterCategory {
  key?: string;
  label?: string;
}

@Component({
  selector: 'app-warehouse-configuration-page',
  standalone: true,
  imports: [
    FormsModule,
    ButtonModule,
    InputGroupModule,
    InputGroupAddonModule,
    TableModule,
    InputNumberModule,
    PopoverModule,
    AutoCompleteModule,
    PaginatorModule,
    TagModule,
    InventoryFilterModal,
    ToastModule,
    ConfirmDialogModule,
    MessageModule,
    SkeletonModule,
  ],
  providers: [MessageService],
  templateUrl: './warehouse-configuration-page.html',
  styleUrl: './warehouse-configuration-page.scss',
})
export class WarehouseConfigurationPage implements OnInit {
  private titleService = inject(Title);

  ngOnInit(): void {
    this.titleService.setTitle('Warehouse Configuration | Pentacore');
    this.store.patch({ includeAll: true });
  }

  private cdr = inject(ChangeDetectorRef);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);

  public store = inject(InventoryStore);
  public categoriesStore = inject(CategoriesStore);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;

  // ── URL query param inputs ─────────────────────────────────────────────
  warehouse_id = input<string | null>(null);
  query = input<string>('');
  category_id = input<string | null>(null);
  sub_category_id = input<string | null>(null);
  status = input<InventoryStatus[]>([]);
  page = input<number>(1);
  page_size = input<number>(10);

  // ── Search & Filter State ──────────────────────────────────────────────
  warehouseSearchQuery = '';
  warehouseSearchSuggestions: string[] = [];
  showFilterModal = false;

  // ── Edit state ─────────────────────────────────────────────────────────
  editingConfigId: number | null = null;
  editingOriginalValues: { lowStockLevel: number; criticalLevel: number } | null = null;
  @ViewChild('configOp') configOp!: Popover;
  activeConfig: Inventory | null = null;

  constructor() {
    effect(() => {
      const q = this.query() ?? '';
      const catId = this.category_id();
      const subCatId = this.sub_category_id();
      const s = this.status() ?? [];
      const p = this.page() ?? 1;
      const ps = this.page_size() ?? 10;

      const statusArray: InventoryStatus[] = Array.isArray(s) ? s : [];

      untracked(() => {
        this.store.patch({
          query: q,
          category: catId ? Number(catId) : null,
          subCategory: subCatId ? Number(subCatId) : null,
          // null → backend will default to active-only; explicit statuses pass through unchanged
          status: statusArray.length ? statusArray : null,
          page: Number(p) || 1,
          pageSize: Number(ps) || 10,
        });

        this.warehouseSearchQuery = q;
      });
    });

    // Called inside the constructor (injection context) so rxMethod can
    // track the signal and re-run automatically whenever loadParams changes.
    this.store.load(this.store.loadParams);
  }

  // ── Navigation helpers ─────────────────────────────────────────────────
  applyFilters(overrides: Record<string, unknown> = {}): void {
    const currentParams = this.route.snapshot.queryParams;

    const categoryId = currentParams['category_id'] || null;
    const subCategoryId = currentParams['sub_category_id'] || null;

    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        query: this.warehouseSearchQuery || null,
        category_id: categoryId,
        sub_category_id: subCategoryId,
        status: currentParams['status'] || null,
        page: 1,
        ...overrides,
      },
      queryParamsHandling: 'merge',
    });
  }

  onWarehouseSearch(event: AutoCompleteCompleteEvent): void {
    const q = event.query.toLowerCase();
    this.warehouseSearchSuggestions = [
      ...new Set(
        this.store
          .items()
          .filter(
            i =>
              i.variation?.product?.name?.toLowerCase().includes(q) ||
              i.variation?.sku?.toLowerCase().includes(q)
          )
          .flatMap(i => [i.variation?.product?.name ?? '', i.variation?.sku ?? ''])
          .filter(Boolean)
      ),
    ];
  }

  applyWarehouseSearch(): void {
    this.applyFilters({ query: this.warehouseSearchQuery || null });
  }

  onWarehouseSearchClear(): void {
    this.warehouseSearchQuery = '';
    this.applyFilters({ query: null });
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

  onPageChange(event: PaginatorState): void {
    const newRows = event.rows ?? this.store.pageSize();
    const newPage =
      event.first !== undefined && event.rows ? Math.floor(event.first / event.rows) + 1 : 1;

    this.applyFilters({ page: newPage, page_size: newRows });
  }

  // ── Editing & Config Actions ───────────────────────────────────────────
  openConfigMenu(event: Event, config: Inventory) {
    this.activeConfig = config;
    this.configOp.show(event);
  }

  enableEdit(cfg: Inventory) {
    if (!cfg || !cfg.id) return;
    this.editingConfigId = cfg.id;
    this.editingOriginalValues = {
      lowStockLevel: cfg.lowStockLevel,
      criticalLevel: cfg.criticalLevel,
    };
    this.cdr.detectChanges();
  }

  saveEdit(item: Inventory) {
    if (item.lowStockLevel < item.criticalLevel) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Invalid Thresholds',
        detail: 'Low stock level must be greater than or equal to the critical stock level.',
      });
      return;
    }

    if (this.store.warehouseId()) {
      this.store.updateThreshold({
        warehouseId: this.store.warehouseId()!,
        variationId: item.variationId,
        payload: {
          criticalLevel: item.criticalLevel || 0,
          lowStockLevel: item.lowStockLevel || 0,
        },
        onSuccess: () => {
          this.editingConfigId = null;
          this.editingOriginalValues = null;
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Thresholds updated successfully.',
          });
          this.cdr.detectChanges();
        },
        onError: () => {
          this.messageService.add({
            severity: 'error',
            summary: 'Update failed',
            detail: 'An error occurred while updating thresholds. Please try again later.',
          });
        },
      });
    }
  }

  cancelEdit(cfg: Inventory) {
    if (this.editingOriginalValues) {
      cfg.lowStockLevel = this.editingOriginalValues.lowStockLevel;
      cfg.criticalLevel = this.editingOriginalValues.criticalLevel;
    }
    this.editingConfigId = null;
    this.editingOriginalValues = null;
    this.cdr.detectChanges();
  }

  toggleAvailability(cfg: Inventory) {
    if (!cfg) return;

    const action = cfg.isActive ? 'unavailable' : 'available';

    this.confirmationService.confirm({
      header: 'Confirm Availability Change',
      message: `Are you sure you want to set this item as ${action}? This will affect its availability for this warehouse.`,
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        if (this.store.warehouseId()) {
          this.store.toggleAvailability({
            warehouseId: this.store.warehouseId()!,
            variationId: cfg.variationId,
            onSuccess: () => {
              this.messageService.add({
                severity: 'success',
                summary: 'Success',
                detail: `Item set as ${action}.`,
              });
              this.store.load({ ...this.store.loadParams(), force: true });
            },
            onError: () => {
              this.messageService.add({
                severity: 'error',
                summary: 'Update failed',
                detail: 'An error occurred while toggling availability.',
              });
            },
          });
        }
      },
    });
  }

  // ── Status Display Helpers ─────────────────────────────────────────────
  computeStatus(item: Inventory): InventoryStatus {
    if (!item.isActive) return InventoryStatus.UNAVAILABLE;

    const available = item.good + item.semiDamaged + item.damaged - item.reserved;

    // Needs Fulfillment is global — any product type backordered
    if (available < 0) return InventoryStatus.NEEDS_FULFILLMENT;

    // Slow Moving items are exempt from stock-level alerts if stock >= 0
    if (item.variation?.product?.type === 'slow moving') return InventoryStatus.SLOW_MOVING;

    if (available === 0) return InventoryStatus.OUT_OF_STOCK;
    if (available <= item.criticalLevel) return InventoryStatus.CRITICAL;
    if (available <= item.lowStockLevel) return InventoryStatus.LOW_STOCK;
    return InventoryStatus.IN_STOCK;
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
      case InventoryStatus.UNAVAILABLE:
        return 'secondary';
      case InventoryStatus.SLOW_MOVING:
        return 'contrast';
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
      whiteSpace: 'nowrap',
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
      case InventoryStatus.SLOW_MOVING:
        return {
          ...base,
          backgroundColor: 'var(--p-orange-50)',
          color: 'var(--p-orange-900)',
          border: 'none',
        };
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
}
