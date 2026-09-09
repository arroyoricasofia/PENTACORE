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
  OnDestroy,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { InputNumberModule } from 'primeng/inputnumber';
import { Popover, PopoverModule } from 'primeng/popover';
import { ActivatedRoute, Router } from '@angular/router';
import { InventoryStore } from '../../store/inventory.store';
import { CategoriesStore } from '../../../categories/categories/categories-store';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { Inventory, InventoryStatus, PermissionAction, ProductType } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import { TagModule } from 'primeng/tag';
import { InventoryFilterModal } from '../inventory-filter-modal/inventory-filter-modal';
import { ToastModule } from 'primeng/toast';
import { MessageModule } from 'primeng/message';
import { SkeletonModule } from 'primeng/skeleton';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { Subject, Subscription } from 'rxjs';
import { debounceTime } from 'rxjs/operators';

interface FilterCategory {
  key?: string;
  label?: string;
}

import { SelectModule } from 'primeng/select';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';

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
    InputTextModule,
    PaginatorModule,
    TagModule,
    InventoryFilterModal,
    ToastModule,
    ConfirmDialogModule,
    MessageModule,
    SkeletonModule,
    SelectModule,
  ],
  providers: [MessageService],
  templateUrl: './warehouse-configuration-page.html',
  styleUrl: './warehouse-configuration-page.scss',
})
export class WarehouseConfigurationPage implements OnInit, OnDestroy {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);

  ngOnInit(): void {
    this.titleService.setTitle(`Warehouse Configuration | ${this.brandThemeService.companyName()}`);
    this.store.patch({ includeAll: true });
    this.searchSub = this.searchSubject.pipe(debounceTime(300)).subscribe(() => {
      this.applyFilters({ query: this.warehouseSearchQuery || null });
    });
  }

  ngOnDestroy(): void {
    this.searchSub?.unsubscribe();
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
  readonly ProductType = ProductType;

  readonly movementTypeOptions = [
    { label: 'All Movement Types', value: null },
    { label: 'Regular Stock', value: ProductType.FAST },
    { label: 'For Order', value: ProductType.SLOW },
  ];

  selectedMovementType: ProductType | null = null;

  warehouse_id = input<string | null>(null);
  query = input<string>('');
  category_id = input<string | null>(null);
  sub_category_id = input<string | null>(null);
  movement_type = input<ProductType | null>(null);
  status = input<InventoryStatus[]>([]);
  page = input<number>(1);
  page_size = input<number>(10);

  warehouseSearchQuery = '';
  private searchSubject = new Subject<void>();
  private searchSub?: Subscription;
  showFilterModal = false;
  selectedCategoryId: string | null = null;

  editingConfigId: number | null = null;
  editingOriginalValues: { lowStockLevel: number; criticalLevel: number; bufferStock: number } | null = null;
  @ViewChild('configOp') configOp!: Popover;
  activeConfig: Inventory | null = null;

  constructor() {
    effect(() => {
      const q = this.query() ?? '';
      const catId = this.category_id();
      const subCatId = this.sub_category_id();
      const s = this.status() ?? [];
      const movementType = this.movement_type() ?? null;
      const p = this.page() ?? 1;
      const ps = this.page_size() ?? 10;

      const statusArray: InventoryStatus[] = Array.isArray(s) ? s : [];

      untracked(() => {
        this.store.patch({
          query: q,
          category: catId ? Number(catId) : null,
          subCategory: subCatId ? Number(subCatId) : null,
          status: statusArray.length ? statusArray : null,
          type: movementType,
          page: Number(p) || 1,
          pageSize: Number(ps) || 10,
        });

        this.warehouseSearchQuery = q;
        this.selectedMovementType = movementType;
      });
    });

    this.store.load(this.store.loadParams);
  }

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

  onSearchInput(): void {
    this.searchSubject.next();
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

  isSlowMoving(cfg: Inventory | null | undefined): boolean {
    return cfg?.variation?.product?.type === ProductType.SLOW;
  }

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
      bufferStock: cfg.bufferStock ?? 0,
    };
    this.cdr.detectChanges();
  }

  saveEdit(item: Inventory) {
    const isSlow = this.isSlowMoving(item);
    if (!isSlow && item.lowStockLevel < item.criticalLevel) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Invalid Thresholds',
        detail: 'Low stock level must be greater than or equal to the critical stock level.',
      });
      return;
    }

    if (this.store.warehouseId()) {
      const criticalLevel = isSlow ? 0 : item.criticalLevel || 0;
      const lowStockLevel = isSlow ? 0 : item.lowStockLevel || 0;

      this.store.updateThreshold({
        warehouseId: this.store.warehouseId()!,
        variationId: item.variationId,
        payload: {
          criticalLevel,
          lowStockLevel,
          bufferStock: item.bufferStock ?? 0,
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
      cfg.bufferStock = this.editingOriginalValues.bufferStock;
    }
    this.editingConfigId = null;
    this.editingOriginalValues = null;
    this.cdr.detectChanges();
  }

  onMovementTypeFilterChange(): void {
    this.applyFilters({ movement_type: this.selectedMovementType || null });
  }

  onCategoryFilterChange(): void {
    if (!this.selectedCategoryId) {
      this.applyFilters({ category_id: null, sub_category_id: null });
      return;
    }
    if (this.selectedCategoryId.startsWith('cat_')) {
      this.applyFilters({ category_id: this.selectedCategoryId.replace('cat_', ''), sub_category_id: null });
    } else if (this.selectedCategoryId.startsWith('sub_')) {
      this.applyFilters({ category_id: null, sub_category_id: this.selectedCategoryId.replace('sub_', '') });
    }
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
}
