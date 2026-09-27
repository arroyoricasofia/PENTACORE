import { Title } from '@angular/platform-browser';
import { Component, effect, inject, input, OnInit, OnDestroy, untracked, ViewChild, ElementRef, AfterViewInit, signal } from '@angular/core';
import { NgStyle } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { FormsModule } from '@angular/forms';
import { SelectButtonModule } from 'primeng/selectbutton';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { PopoverModule } from 'primeng/popover';
import { ActivatedRoute, Router } from '@angular/router';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { MessageModule } from 'primeng/message';
import { SkeletonModule } from 'primeng/skeleton';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, finalize } from 'rxjs/operators';
import { InventoryStore } from '../../store/inventory.store';
import { InventoryStatus, ProductType, PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import { ContactSupplierModal } from '../contact-supplier-modal/contact-supplier-modal';
import { CreateReportModal, GenerateReportEvent } from '../create-report-modal/create-report-modal';
import { InventoryReportsApiService } from '../../services/inventory-reports-api';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';

interface InventoryRow {
  id?: number;
  warehouseId?: string;
  variationId?: number;
  isActive: boolean;
  good: number;
  semiDamaged: number;
  damaged: number;
  reserved: number;
  criticalLevel: number;
  lowStockLevel: number;
  bufferStock?: number;
  supplierStocks?: number;
  supplier_stocks?: number;
  variation?: {
    id?: number;
    name?: string | null;
    sku?: string | null;
    product?: { name?: string | null; type?: string | null } | null;
  } | null;
}

@Component({
  selector: 'app-inventory-page',
  standalone: true,
  imports: [
    InputGroupModule,
    InputGroupAddonModule,
    InputTextModule,
    ButtonModule,
    SelectModule,
    FormsModule,
    SelectButtonModule,
    TableModule,
    TagModule,
    PopoverModule,
    PaginatorModule,
    MessageModule,
    SkeletonModule,
    ToastModule,
    NgStyle,
    ContactSupplierModal,
    CreateReportModal,
  ],
  providers: [MessageService],
  templateUrl: './inventory-page.html',
  styleUrls: ['./inventory-page.scss'],
})
export class InventoryPage implements OnInit, AfterViewInit, OnDestroy {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private messageService = inject(MessageService);
  private reportsApi = inject(InventoryReportsApiService);

  protected store = inject(InventoryStore);

  @ViewChild('topScrollbar') topScrollbarRef?: ElementRef<HTMLDivElement>;
  @ViewChild('bottomScrollbar') bottomScrollbarRef?: ElementRef<HTMLDivElement>;
  @ViewChild('tableContainer') tableContainerRef?: ElementRef<HTMLDivElement>;

  topScrollbarWidth = '1450px';
  showHorizontalScrollbars = signal(false);
  private isSyncingScroll = false;

  showCreateReportModal = signal(false);
  isGeneratingReport = signal(false);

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

  isSlowMoving(item: InventoryRow | null | undefined): boolean {
    return item?.variation?.product?.type === ProductType.SLOW;
  }
  readonly InventoryStatus = InventoryStatus;

  private router = inject(Router);
  private route = inject(ActivatedRoute);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;

  constructor() {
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
        this.selectedStatus =
          statusArray.length === 1 ? statusArray[0] : statusArray.length === 0 ? 'all' : null;
      });
    });
  }

  ngAfterViewInit(): void {
    const tableWrapper = this.tableContainerRef?.nativeElement?.querySelector(
      '.p-datatable-table-container, .p-datatable-wrapper'
    ) as HTMLElement | null;

    if (tableWrapper) {
      this.syncTopScrollbarWidth(tableWrapper);
      queueMicrotask(() => this.syncTopScrollbarWidth(tableWrapper));
      tableWrapper.addEventListener('scroll', (e: Event) => this.onScrollSource(e.target as HTMLElement));
      if (typeof ResizeObserver !== 'undefined') {
        const resizeObserver = new ResizeObserver(() => this.syncTopScrollbarWidth(tableWrapper));
        resizeObserver.observe(tableWrapper);
      }
    }
  }

  private syncTopScrollbarWidth(tableWrapper: Element): void {
    if (tableWrapper.scrollWidth && tableWrapper.clientWidth) {
      this.topScrollbarWidth = `${tableWrapper.scrollWidth}px`;
      this.showHorizontalScrollbars.set(tableWrapper.scrollWidth > tableWrapper.clientWidth + 1);
    }
  }

  onTopScroll(event: Event): void {
    this.onScrollSource(event.target as HTMLElement);
  }

  onBottomScroll(event: Event): void {
    this.onScrollSource(event.target as HTMLElement);
  }

  private onScrollSource(source: HTMLElement): void {
    if (this.isSyncingScroll) return;
    this.isSyncingScroll = true;

    const scrollLeft = source.scrollLeft;
    const topDiv = this.topScrollbarRef?.nativeElement;
    const bottomDiv = this.bottomScrollbarRef?.nativeElement;
    const tableWrapper = this.tableContainerRef?.nativeElement?.querySelector(
      '.p-datatable-table-container, .p-datatable-wrapper'
    ) as HTMLElement | null;

    if (topDiv && topDiv !== source) {
      topDiv.scrollLeft = scrollLeft;
    }
    if (bottomDiv && bottomDiv !== source) {
      bottomDiv.scrollLeft = scrollLeft;
    }
    if (tableWrapper && tableWrapper !== source) {
      tableWrapper.scrollLeft = scrollLeft;
    }

    requestAnimationFrame(() => {
      this.isSyncingScroll = false;
    });
  }

  get statusOptions() {
    const summary = this.store.summary();
    return [
      { label: 'All', value: 'all' },
      {
        label: `${summary?.backorder ?? summary?.needsFulfillment ?? 0} Backorder`,
        value: InventoryStatus.BACKORDER,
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
        label: `${summary?.inactive ?? 0} Unavailable`,
        value: InventoryStatus.UNAVAILABLE,
        color: '#64748b',
      },
    ];
  }

  selectedStatus: string | null = 'all';
  selectedMovementType: ProductType | null = null;

  activeItem: InventoryRow | null = null;
  showSupplierModal = false;

  readonly typeOptions = [
    { label: 'All Movement Types', value: null },
    { label: 'Regular Stock', value: ProductType.FAST, icon: 'pi pi-bolt' },
    { label: 'For Order', value: ProductType.SLOW, icon: 'pi pi-clock' },
  ];

  inventorySearchQuery = '';
  private searchSubject = new Subject<void>();
  private searchSub?: Subscription;

  ngOnInit(): void {
    this.titleService.setTitle(`Inventory | ${this.brandThemeService.companyName()}`);
    this.store.load(this.store.loadParams);

    this.searchSub = this.searchSubject.pipe(debounceTime(300)).subscribe(() => {
      this.applyFilters();
    });
  }

  ngOnDestroy(): void {
    this.searchSub?.unsubscribe();
  }

  applyFilters(overrides: Record<string, unknown> = {}): void {
    const currentParams = this.route.snapshot.queryParams;

    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        query: this.inventorySearchQuery || null,
        category_id: currentParams['category_id'] || null,
        sub_category_id: currentParams['sub_category_id'] || null,
        status: this.selectedStatus && this.selectedStatus !== 'all' ? [this.selectedStatus] : null,
        movement_type: this.selectedMovementType || null,
        page: 1,
        ...overrides,
      },
      queryParamsHandling: 'merge',
    });
  }

  onSearchInput(): void {
    this.searchSubject.next();
  }

  onInventorySearchClear(): void {
    this.inventorySearchQuery = '';
    this.applyFilters({ query: null });
  }

  selectActiveItem(item: InventoryRow): void {
    this.activeItem = item;
  }

  onContactSupplier(): void {
    this.showSupplierModal = true;
  }

  getPoType(item?: InventoryRow | null): 'BACKORDER' | 'GENERAL' | 'RESTOCK' {
    if (!item) return 'RESTOCK';

    const itemObj = item as unknown as Record<string, unknown>;
    const status = (itemObj['status'] as string | undefined) || null;
    const netGood = (item.good ?? 0) - (item.reserved ?? 0);

    if (status === InventoryStatus.BACKORDER || status === 'backorder' || netGood < 0) {
      return 'BACKORDER';
    }

    if (status === InventoryStatus.IN_STOCK || status === 'in_stock') {
      return 'GENERAL';
    }

    if (!status && netGood > 0 && item.good >= (item.lowStockLevel ?? 10)) {
      return 'GENERAL';
    }

    return 'RESTOCK';
  }

  onIssuePO(item?: InventoryRow): void {
    const targetItem = item || this.activeItem;
    if (!targetItem) {
      this.router.navigate(['/purchase-orders/create']);
      return;
    }
    const itemObj = targetItem as unknown as Record<string, unknown>;
    const whId = (this.warehouse_id() || itemObj['warehouseId'] || itemObj['warehouse_id'] || (itemObj['warehouse'] as Record<string, unknown>)?.[
      'id'
    ]) as string | undefined;
    const varId = (itemObj['variationId'] || itemObj['variation_id'] || (itemObj['variation'] as Record<string, unknown>)?.[
      'id'
    ]) as number | undefined;

    const netStock = (targetItem.good ?? 0) - (targetItem.reserved ?? 0);
    const targetLevel = (targetItem.lowStockLevel ?? 0) + (targetItem.bufferStock ?? 0);
    const status = this.computeStatus(targetItem);
    const isPriorityStatus = [
      InventoryStatus.OUT_OF_STOCK,
      InventoryStatus.CRITICAL,
      InventoryStatus.LOW_STOCK,
      InventoryStatus.BACKORDER,
    ].includes(status);

    const recommendedQty = isPriorityStatus
      ? Math.max(1, targetLevel - netStock)
      : 1;

    const poType = this.getPoType(targetItem);

    this.router.navigate(['/purchase-orders/create'], {
      queryParams: {
        warehouse_id: whId || undefined,
        variation_id: varId || undefined,
        shortfall: recommendedQty,
        po_type: poType,
      },
    });
  }

  onIssueTO(): void {
    this.router.navigate(['/receiving']);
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

  computeStatus(item: InventoryRow): InventoryStatus {
    const raw = item as unknown as Record<string, unknown>;
    const active = item.isActive ?? (raw['is_active'] as boolean | undefined) ?? true;
    if (!active) return InventoryStatus.UNAVAILABLE;

    const good = item.good ?? (raw['good'] as number | undefined) ?? 0;
    const semiDamaged = item.semiDamaged ?? (raw['semi_damaged'] as number | undefined) ?? 0;
    const damaged = item.damaged ?? (raw['damaged'] as number | undefined) ?? 0;
    const reserved = item.reserved ?? (raw['reserved'] as number | undefined) ?? 0;
    const critical = item.criticalLevel ?? (raw['critical_level'] as number | undefined) ?? 0;
    const lowStock = item.lowStockLevel ?? (raw['low_stock_level'] as number | undefined) ?? 0;

    const available = good + semiDamaged + damaged - reserved;
    if (available < 0) return InventoryStatus.BACKORDER;
    if (available === 0) return InventoryStatus.OUT_OF_STOCK;
    if (available <= critical) return InventoryStatus.CRITICAL;
    if (available <= lowStock) return InventoryStatus.LOW_STOCK;
    return InventoryStatus.IN_STOCK;
  }

  getAvailableGood(item: { good?: number; reserved?: number | null }): number {
    const raw = item as unknown as Record<string, unknown>;
    const g = item.good ?? (raw['good'] as number | undefined) ?? 0;
    const r = item.reserved ?? (raw['reserved'] as number | undefined) ?? 0;
    return Math.max(0, g - r);
  }

  getFulfillmentNeeded(item: InventoryRow): number {
    const raw = item as unknown as Record<string, unknown>;
    const good = item.good ?? (raw['good'] as number | undefined) ?? 0;
    const semiDamaged = item.semiDamaged ?? (raw['semi_damaged'] as number | undefined) ?? 0;
    const damaged = item.damaged ?? (raw['damaged'] as number | undefined) ?? 0;
    const reserved = item.reserved ?? (raw['reserved'] as number | undefined) ?? 0;

    const available = good + semiDamaged + damaged - reserved;
    return available < 0 ? Math.abs(available) : 0;
  }

  getStatusSeverity(
    status: string
  ): 'success' | 'danger' | 'warn' | 'secondary' | 'info' | 'contrast' {
    switch (status) {
      case InventoryStatus.BACKORDER:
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
      case InventoryStatus.BACKORDER:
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
      case InventoryStatus.BACKORDER:
        return 'Backorder';
      case InventoryStatus.OUT_OF_STOCK:
        return 'Out of Stock';
      case InventoryStatus.LOW_STOCK:
        return 'Low Stock';
      case InventoryStatus.SLOW_MOVING:
        return 'For Order';
      case InventoryStatus.UNAVAILABLE:
        return 'Unavailable';
      case InventoryStatus.IN_STOCK:
        return 'In Stock';
      case InventoryStatus.CRITICAL:
      default:
        return 'Critical';
    }
  }

  onSupplierStocksUpdated(event: { variationId: number; totalSupplierStocks: number }): void {
    this.store.updateSupplierStocks(event.variationId, event.totalSupplierStocks);
  }

  onGenerateReport(event: GenerateReportEvent): void {
    this.isGeneratingReport.set(true);
    this.messageService.add({
      severity: 'info',
      summary: 'Generating Report',
      detail: `Generating ${event.format.toUpperCase()} inventory report. Please wait...`,
      life: 4000,
    });

    const request$ =
      event.format === 'pdf'
        ? this.reportsApi.downloadPdf(event.params)
        : this.reportsApi.exportCsv(event.params);

    request$
      .pipe(
        finalize(() => {
          this.isGeneratingReport.set(false);
        })
      )
      .subscribe({
        next: (blob: Blob) => {
          const url = window.URL.createObjectURL(blob);
          const anchor = document.createElement('a');
          anchor.href = url;
          const timestamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
          const presetPart =
            event.params.preset && event.params.preset !== 'custom'
              ? `_${event.params.preset}`
              : '';
          anchor.download = `inventory_report${presetPart}_${timestamp}.${event.format}`;
          anchor.click();
          window.URL.revokeObjectURL(url);

          this.messageService.add({
            severity: 'success',
            summary: 'Report Ready',
            detail: `Inventory ${event.format.toUpperCase()} report downloaded successfully.`,
          });
        },
        error: (err) => {
          console.error('InventoryPage: Failed to generate report', err);
          this.messageService.add({
            severity: 'error',
            summary: 'Generation Failed',
            detail: err?.error?.message || 'Failed to generate inventory report. Please try again.',
          });
        },
      });
  }
}
