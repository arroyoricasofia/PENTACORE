import { Title } from '@angular/platform-browser';
import { Component, effect, computed, inject, input, OnInit, OnDestroy, untracked, ViewChild, ElementRef, AfterViewInit, signal } from '@angular/core';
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
import { TooltipModule } from 'primeng/tooltip';
import { MessageService } from 'primeng/api';
import { DatePickerModule } from 'primeng/datepicker';
import { BadgeModule } from 'primeng/badge';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, finalize } from 'rxjs/operators';
import { InventoryStore } from '../../store/inventory.store';
import { InventoryStatus, ProductType, PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import { ContactSupplierModal } from '../contact-supplier-modal/contact-supplier-modal';
import { CreateReportModal, GenerateReportEvent } from '../create-report-modal/create-report-modal';
import { InventoryReportsApiService } from '../../services/inventory-reports-api';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import { InventoryCategorySummary } from '../inventory-category-summary/inventory-category-summary';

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
  hasMovementToday?: boolean;
  has_movement_today?: boolean;
  lastMovementAt?: string | null;
  last_movement_at?: string | null;
  movementCountToday?: number;
  movement_count_today?: number;
  hasMovementOnDate?: boolean;
  has_movement_on_date?: boolean;
  lastMovementOnDateAt?: string | null;
  last_movement_on_date_at?: string | null;
  movementCountOnDate?: number;
  movement_count_on_date?: number;
  startOfDayGood?: number;
  start_of_day_good?: number;
  netChangeToday?: number;
  net_change_today?: number;
  startOfDateGood?: number;
  start_of_date_good?: number;
  netChangeOnDate?: number;
  net_change_on_date?: number;
  startOfDayDamaged?: number;
  start_of_day_damaged?: number;
  netChangeDamagedToday?: number;
  net_change_damaged_today?: number;
  startOfDateDamaged?: number;
  start_of_date_damaged?: number;
  netChangeDamagedOnDate?: number;
  net_change_damaged_on_date?: number;
  startOfDaySemiDamaged?: number;
  start_of_day_semi_damaged?: number;
  netChangeSemiDamagedToday?: number;
  net_change_semi_damaged_today?: number;
  startOfDateSemiDamaged?: number;
  start_of_date_semi_damaged?: number;
  netChangeSemiDamagedOnDate?: number;
  net_change_semi_damaged_on_date?: number;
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
    TooltipModule,
    DatePickerModule,
    NgStyle,
    BadgeModule,
    ProgressSpinnerModule,
    ContactSupplierModal,
    CreateReportModal,
    InventoryCategorySummary,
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

  topScrollbarWidth = '0px';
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
  has_movement = input<string | boolean | null>(null);
  page = input<number>(1);
  page_size = input<number>(10);

  maxDate = (() => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    return yesterday;
  })();
  selectedDate: Date | null = null;

  isHistoricalView = computed(() => {
    return Boolean(this.store.date());
  });

  selectedHasMovement = signal<boolean>(false);

  hasMovementFilter = computed(() => {
    return this.selectedHasMovement();
  });

  movementFilterButtonLabel = computed(() => {
    return this.isHistoricalView() ? 'Moved on Date' : 'Moved Today';
  });

  movementFilterTooltip = computed(() => {
    return this.isHistoricalView()
      ? 'Show only items with stock movements on this date'
      : 'Show only items with stock movements recorded today';
  });

  formattedSelectedDate = computed(() => {
    const d = this.store.date();
    return d
      ? d.toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })
      : '';
  });

  minDate = computed(() => this.store.earliestSnapshotDate());
  disabledDates = computed(() => this.store.disabledSnapshotDates());
  isDatepickerDisabled = computed(() => {
    if (this.store.loadingSnapshotDates()) return false;
    return !this.store.hasSnapshotDates();
  });
  datepickerPlaceholder = computed(() => {
    if (this.store.loadingSnapshotDates()) return 'Loading dates...';
    if (!this.store.hasSnapshotDates()) return 'No historical records';
    return 'Select Date';
  });

  isDateAvailable(cellDate: { year: number; month: number; day: number } | null | undefined): boolean {
    if (!cellDate) return false;
    const month = String(cellDate.month + 1).padStart(2, '0');
    const day = String(cellDate.day).padStart(2, '0');
    const iso = `${cellDate.year}-${month}-${day}`;
    return this.store.availableSnapshotDatesSet().has(iso);
  }

  readonly ProductType = ProductType;

  isSlowMoving(item: InventoryRow | null | undefined): boolean {
    if (!item) return false;
    const directType = item.variation?.product?.type;
    if (directType) {
      return directType === ProductType.SLOW;
    }
    const raw = item as unknown as Record<string, unknown>;
    const variation = raw['variation'] as Record<string, unknown> | undefined;
    const product = variation?.['product'] as Record<string, unknown> | undefined;
    return product?.['type'] === ProductType.SLOW;
  }

  hasMovedToday(item: InventoryRow | null | undefined): boolean {
    if (!item) return false;
    const raw = item as unknown as Record<string, unknown>;
    return Boolean(item.hasMovementToday ?? raw['has_movement_today']);
  }

  getStartOfDayStock(item: InventoryRow | null | undefined): number {
    if (!item) return 0;
    const raw = item as unknown as Record<string, unknown>;
    if (this.isHistoricalView()) {
      const val = item.startOfDateGood ?? (raw['start_of_date_good'] as number | undefined);
      return Number(val ?? item.good ?? (raw['good'] as number | undefined) ?? 0);
    }
    const val = item.startOfDayGood ?? (raw['start_of_day_good'] as number | undefined);
    return Number(val ?? item.good ?? (raw['good'] as number | undefined) ?? 0);
  }

  getNetChangeToday(item: InventoryRow | null | undefined): number {
    if (!item) return 0;
    const raw = item as unknown as Record<string, unknown>;
    if (this.isHistoricalView()) {
      const val = item.netChangeOnDate ?? (raw['net_change_on_date'] as number | undefined);
      return Number(val ?? 0);
    }
    const val = item.netChangeToday ?? (raw['net_change_today'] as number | undefined);
    return Number(val ?? 0);
  }

  getNetChangeDamaged(item: InventoryRow | null | undefined): number {
    if (!item) return 0;
    const raw = item as unknown as Record<string, unknown>;
    if (this.isHistoricalView()) {
      const val = item.netChangeDamagedOnDate ?? (raw['net_change_damaged_on_date'] as number | undefined);
      return Number(val ?? 0);
    }
    const val = item.netChangeDamagedToday ?? (raw['net_change_damaged_today'] as number | undefined);
    return Number(val ?? 0);
  }

  getStartOfDayDamaged(item: InventoryRow | null | undefined): number {
    if (!item) return 0;
    const raw = item as unknown as Record<string, unknown>;
    if (this.isHistoricalView()) {
      const val = item.startOfDateDamaged ?? (raw['start_of_date_damaged'] as number | undefined);
      return Number(val ?? item.damaged ?? (raw['damaged'] as number | undefined) ?? 0);
    }
    const val = item.startOfDayDamaged ?? (raw['start_of_day_damaged'] as number | undefined);
    return Number(val ?? item.damaged ?? (raw['damaged'] as number | undefined) ?? 0);
  }

  getNetChangeSemiDamaged(item: InventoryRow | null | undefined): number {
    if (!item) return 0;
    const raw = item as unknown as Record<string, unknown>;
    if (this.isHistoricalView()) {
      const val = item.netChangeSemiDamagedOnDate ?? (raw['net_change_semi_damaged_on_date'] as number | undefined);
      return Number(val ?? 0);
    }
    const val = item.netChangeSemiDamagedToday ?? (raw['net_change_semi_damaged_today'] as number | undefined);
    return Number(val ?? 0);
  }

  getStartOfDaySemiDamaged(item: InventoryRow | null | undefined): number {
    if (!item) return 0;
    const raw = item as unknown as Record<string, unknown>;
    if (this.isHistoricalView()) {
      const val = item.startOfDateSemiDamaged ?? (raw['start_of_date_semi_damaged'] as number | undefined);
      return Number(val ?? item.semiDamaged ?? (raw['semi_damaged'] as number | undefined) ?? 0);
    }
    const val = item.startOfDaySemiDamaged ?? (raw['start_of_day_semi_damaged'] as number | undefined);
    return Number(val ?? item.semiDamaged ?? (raw['semi_damaged'] as number | undefined) ?? 0);
  }

  formatNetChange(val: number): string {
    if (val > 0) return `+${val}`;
    return `${val}`;
  }

  getNetChangeClass(val: number): string {
    if (val > 0) return 'diff-positive';
    if (val < 0) return 'diff-negative';
    return 'diff-zero';
  }

  getNetChangeTooltip(item: InventoryRow | null | undefined): string {
    const diff = this.getNetChangeToday(item);
    const scope = this.isHistoricalView() ? 'that day' : 'today';
    if (diff > 0) return `+${diff} net good units recorded ${scope}`;
    if (diff < 0) return `${diff} net good units recorded ${scope}`;
    return `No net change in good stock ${scope}`;
  }

  getDamagedTooltip(item: InventoryRow | null | undefined): string {
    if (!item) return '';
    const raw = item as unknown as Record<string, unknown>;
    const current = Number(item.damaged ?? (raw['damaged'] as number | undefined) ?? 0);
    const start = this.getStartOfDayDamaged(item);
    const diff = this.getNetChangeDamaged(item);
    const scope = this.isHistoricalView() ? 'that day' : 'today';
    const diffStr = diff > 0 ? `+${diff}` : `${diff}`;
    return `Damaged: ${current} currently (Started at ${start} • ${diffStr} ${scope})`;
  }

  getSemiDamagedTooltip(item: InventoryRow | null | undefined): string {
    if (!item) return '';
    const raw = item as unknown as Record<string, unknown>;
    const current = Number(item.semiDamaged ?? (raw['semi_damaged'] as number | undefined) ?? 0);
    const start = this.getStartOfDaySemiDamaged(item);
    const diff = this.getNetChangeSemiDamaged(item);
    const scope = this.isHistoricalView() ? 'that day' : 'today';
    const diffStr = diff > 0 ? `+${diff}` : `${diff}`;
    return `Semi-Damaged: ${current} currently (Started at ${start} • ${diffStr} ${scope})`;
  }

  getMovementTooltip(item: InventoryRow | null | undefined): string {
    if (!item) return 'Movement recorded today';
    const raw = item as unknown as Record<string, unknown>;
    const count = item.movementCountToday ?? (raw['movement_count_today'] as number | undefined) ?? 1;
    const lastAt = item.lastMovementAt ?? (raw['last_movement_at'] as string | undefined);
    const countLabel = count === 1 ? '1 movement' : `${count} movements`;

    const goodDiff = this.getNetChangeToday(item);
    const damDiff = this.getNetChangeDamaged(item);
    const semiDiff = this.getNetChangeSemiDamaged(item);

    const parts: string[] = [];
    if (goodDiff !== 0) parts.push(`Good: ${this.formatNetChange(goodDiff)}`);
    if (damDiff !== 0) parts.push(`Damaged: ${this.formatNetChange(damDiff)}`);
    if (semiDiff !== 0) parts.push(`Semi-Damaged: ${this.formatNetChange(semiDiff)}`);
    const details = parts.length > 0 ? ` (${parts.join(', ')})` : '';

    if (!lastAt) {
      return `${countLabel} recorded today${details}`;
    }
    const timeStr = new Date(lastAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return `${countLabel} today • Last at ${timeStr}${details}`;
  }

  hasMovedOnDate(item: InventoryRow | null | undefined): boolean {
    if (!item) return false;
    const raw = item as unknown as Record<string, unknown>;
    return Boolean(item.hasMovementOnDate ?? raw['has_movement_on_date']);
  }

  getMovementOnDateTooltip(item: InventoryRow | null | undefined): string {
    if (!item) return 'Movement recorded that day';
    const raw = item as unknown as Record<string, unknown>;
    const count = (item.movementCountOnDate ?? (raw['movement_count_on_date'] as number | undefined) ?? 1) as number;
    const lastAt = (item.lastMovementOnDateAt ?? (raw['last_movement_on_date_at'] as string | undefined));
    const countLabel = count === 1 ? '1 movement' : `${count} movements`;

    const goodDiff = this.getNetChangeToday(item);
    const damDiff = this.getNetChangeDamaged(item);
    const semiDiff = this.getNetChangeSemiDamaged(item);

    const parts: string[] = [];
    if (goodDiff !== 0) parts.push(`Good: ${this.formatNetChange(goodDiff)}`);
    if (damDiff !== 0) parts.push(`Damaged: ${this.formatNetChange(damDiff)}`);
    if (semiDiff !== 0) parts.push(`Semi-Damaged: ${this.formatNetChange(semiDiff)}`);
    const details = parts.length > 0 ? ` (${parts.join(', ')})` : '';

    if (!lastAt) return `${countLabel} recorded that day${details}`;
    const timeStr = new Date(lastAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return `${countLabel} that day • Last at ${timeStr}${details}`;
  }

  copySku(sku: string | null | undefined, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    if (!sku) return;

    if (navigator?.clipboard?.writeText) {
      navigator.clipboard
        .writeText(sku)
        .then(() => {
          this.messageService.add({
            severity: 'success',
            summary: 'Copied',
            detail: 'SKU copied to clipboard',
            life: 2000,
          });
        })
        .catch(() => {
          this.fallbackCopy(sku);
        });
    } else {
      this.fallbackCopy(sku);
    }
  }

  private fallbackCopy(text: string): void {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      this.messageService.add({
        severity: 'success',
        summary: 'Copied',
        detail: 'SKU copied to clipboard',
        life: 2000,
      });
    } catch {
      this.messageService.add({
        severity: 'warn',
        summary: 'Copy Failed',
        detail: 'Please copy the SKU manually',
        life: 3000,
      });
    }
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
      const rawHasMovement = this.has_movement();
      const hasMovementBool =
        rawHasMovement === true ||
        rawHasMovement === 'true' ||
        rawHasMovement === '1';
      const p = this.page() ?? 1;
      const ps = this.page_size() ?? 10;

      const rawArray: unknown[] = Array.isArray(s) ? s : s ? [s] : [];
      const statusArray: InventoryStatus[] = rawArray.filter(
        (item): item is InventoryStatus =>
          typeof item === 'string' &&
          Boolean(item) &&
          item !== 'null' &&
          item !== 'undefined' &&
          item !== 'all' &&
          Object.values(InventoryStatus).includes(item as InventoryStatus)
      );

      let parsedDate: Date | null = null;
      if (d) {
        const parts = d.split('-').map(Number);
        if (parts.length === 3 && !parts.some(isNaN)) {
          parsedDate = new Date(parts[0], parts[1] - 1, parts[2]);
        } else {
          parsedDate = new Date(d);
        }
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        if (parsedDate.getTime() >= today.getTime()) {
          parsedDate = null;
        }
      }

      untracked(() => {
        this.selectedHasMovement.set(hasMovementBool);
        this.store.patch({
          query: q,
          status: statusArray.length ? statusArray : null,
          type: movementType,
          category: catId ? Number(catId) : null,
          subCategory: subCatId ? Number(subCatId) : null,
          date: parsedDate,
          hasMovement: hasMovementBool,
          page: Number(p) || 1,
          pageSize: Number(ps) || 10,
        });

        this.inventorySearchQuery = q;
        this.selectedMovementType = movementType;
        this.selectedStatus =
          statusArray.length === 1 ? statusArray[0] : statusArray.length === 0 ? 'all' : null;
        this.selectedDate = parsedDate;
      });
    });

    effect(() => {
      // Re-evaluate scrollbar width whenever items or loading status change
      this.store.items();
      this.store.loading();
      const outerContainer = this.tableContainerRef?.nativeElement as HTMLElement | null;
      const tableWrapper = outerContainer?.querySelector(
        '.p-datatable-table-container, .p-datatable-wrapper'
      ) as HTMLElement | null;
      if (tableWrapper) {
        queueMicrotask(() => this.syncTopScrollbarWidth(tableWrapper));
      }
    });

    effect(() => {
      const requestedDate = this.date();
      const loading = this.store.loadingSnapshotDates();
      const hasDates = this.store.hasSnapshotDates();

      if (!requestedDate || loading) return;

      const dateSet = this.store.availableSnapshotDatesSet();
      if (hasDates && !dateSet.has(requestedDate)) {
        untracked(() => {
          this.messageService.add({
            severity: 'warn',
            summary: 'No Historical Record',
            detail: `No closing snapshot exists for ${requestedDate}. Showing live inventory instead.`,
            life: 4000,
          });
          this.applyFilters({ date: null, page: 1 });
        });
      }
    });
  }

  ngAfterViewInit(): void {
    const outerContainer = this.tableContainerRef?.nativeElement as HTMLElement | null;
    const tableWrapper = outerContainer?.querySelector(
      '.p-datatable-table-container, .p-datatable-wrapper'
    ) as HTMLElement | null;

    if (tableWrapper) {
      // Initial sync — run immediately, after microtask, and after next frame
      this.syncTopScrollbarWidth(tableWrapper);
      queueMicrotask(() => this.syncTopScrollbarWidth(tableWrapper));
      requestAnimationFrame(() => this.syncTopScrollbarWidth(tableWrapper));

      // Sync scroll position from the table to the proxy bars
      tableWrapper.addEventListener('scroll', (e: Event) =>
        this.onScrollSource(e.target as HTMLElement)
      );

      if (typeof ResizeObserver !== 'undefined') {
        const resizeObserver = new ResizeObserver(() =>
          this.syncTopScrollbarWidth(tableWrapper)
        );
        resizeObserver.observe(tableWrapper);
        if (outerContainer) {
          resizeObserver.observe(outerContainer);
        }
        const innerTable = tableWrapper.querySelector('table, .p-datatable-table');
        if (innerTable) {
          resizeObserver.observe(innerTable);
        }
      }
    }
  }

  private syncTopScrollbarWidth(tableWrapper: Element): void {
    const tableEl = tableWrapper as HTMLElement;
    const innerTable = tableEl.querySelector('table, .p-datatable-table') as HTMLElement | null;
    const scrollWidth = innerTable
      ? Math.max(innerTable.scrollWidth, innerTable.offsetWidth, tableEl.scrollWidth)
      : tableEl.scrollWidth;
    const clientWidth = tableEl.clientWidth;

    if (scrollWidth && clientWidth) {
      const topDiv = this.topScrollbarRef?.nativeElement;
      const topClientWidth = topDiv?.clientWidth || clientWidth;

      const tableMaxScroll = scrollWidth - clientWidth;
      const dummyWidth = tableMaxScroll > 0 ? topClientWidth + tableMaxScroll : scrollWidth;

      this.topScrollbarWidth = `${dummyWidth}px`;
      this.showHorizontalScrollbars.set(tableMaxScroll > 0);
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

    const topDiv = this.topScrollbarRef?.nativeElement;
    const bottomDiv = this.bottomScrollbarRef?.nativeElement;
    const tableWrapper = this.tableContainerRef?.nativeElement?.querySelector(
      '.p-datatable-table-container, .p-datatable-wrapper'
    ) as HTMLElement | null;

    const sourceMax = source.scrollWidth - source.clientWidth;
    const ratio = sourceMax > 0 ? Math.min(1, Math.max(0, source.scrollLeft / sourceMax)) : 0;

    const targets = [topDiv, bottomDiv, tableWrapper].filter(
      (el): el is HTMLElement => Boolean(el) && el !== source
    );

    for (const target of targets) {
      const targetMax = target.scrollWidth - target.clientWidth;
      if (targetMax > 0) {
        target.scrollLeft = ratio >= 0.99 ? targetMax : Math.round(ratio * targetMax);
      }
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
        label: `${summary?.slowMoving ?? 0} For Order`,
        value: InventoryStatus.SLOW_MOVING,
        color: '#ea580c',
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

    this.searchSub = this.searchSubject.pipe(debounceTime(300)).subscribe(() => {
      this.applyFilters();
    });
  }

  ngOnDestroy(): void {
    this.searchSub?.unsubscribe();
  }

  applyFilters(overrides: Record<string, unknown> = {}): void {
    const currentParams = { ...this.route.snapshot.queryParams };

    const movementVal =
      'has_movement' in overrides
        ? overrides['has_movement']
        : this.selectedHasMovement()
          ? 'true'
          : null;

    const merged: Record<string, unknown> = {
      ...currentParams,
      query: this.inventorySearchQuery || null,
      category_id: currentParams['category_id'] || null,
      sub_category_id: currentParams['sub_category_id'] || null,
      status:
        this.selectedStatus &&
        this.selectedStatus !== 'all' &&
        this.selectedStatus !== 'null' &&
        this.selectedStatus !== 'undefined'
          ? [this.selectedStatus]
          : null,
      movement_type: this.selectedMovementType || null,
      has_movement: movementVal,
      page: 1,
      ...overrides,
    };

    const queryParams: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(merged)) {
      if (value !== null && value !== undefined && value !== '' && value !== 'null') {
        queryParams[key] = value;
      }
    }

    this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
    });
  }

  toggleMovementOnly(): void {
    const nextVal = !this.selectedHasMovement();
    this.selectedHasMovement.set(nextVal);
    this.store.patch({ hasMovement: nextVal, page: 1 });
    this.applyFilters({ has_movement: nextVal ? 'true' : null, page: 1 });
  }

  onDateChange(date: Date | null): void {
    if (!date) {
      this.applyFilters({ date: null, page: 1 });
      return;
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (date.getTime() >= today.getTime()) {
      this.selectedDate = null;
      this.applyFilters({ date: null, page: 1 });
      return;
    }
    const iso = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0'),
    ].join('-');

    if (this.store.hasSnapshotDates() && !this.store.availableSnapshotDatesSet().has(iso)) {
      this.messageService.add({
        severity: 'warn',
        summary: 'No Historical Record',
        detail: `No closing snapshot exists for ${iso}.`,
        life: 3000,
      });
      this.selectedDate = null;
      this.applyFilters({ date: null, page: 1 });
      return;
    }

    this.applyFilters({ date: iso, page: 1 });
  }

  clearDateFilter(): void {
    this.selectedDate = null;
    this.applyFilters({ date: null, page: 1 });
  }

  onSearchInput(): void {
    this.searchSubject.next();
  }

  onInventorySearchClear(): void {
    this.inventorySearchQuery = '';
    this.applyFilters({ query: null });
  }

  isCategorySelected(catId: number | null): boolean {
    const currentCatId = this.store.category();
    if (catId === null) {
      return currentCatId === null && this.category_id() === 'uncategorized';
    }
    return currentCatId === catId;
  }

  onSelectCategory(catId: number | null): void {
    if (this.isCategorySelected(catId)) {
      this.applyFilters({ category_id: null, sub_category_id: null, page: 1 });
    } else if (catId !== null) {
      this.applyFilters({ category_id: String(catId), sub_category_id: null, page: 1 });
    }
  }

  selectActiveItem(item: InventoryRow): void {
    this.activeItem = item;
  }

  canEditSupplierStocks(): boolean {
    return this.authService.hasPermission(PermissionAction.SUPPLIER_MANAGE);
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

  onStatusChange(event: { value?: string | null }): void {
    const val = event.value;
    if (!val || val === 'all' || val === 'null' || val === 'undefined') {
      this.selectedStatus = 'all';
      this.applyFilters({ status: null });
    } else {
      this.selectedStatus = val;
      this.applyFilters({ status: [val] });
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

    const available = good + semiDamaged + damaged - reserved;
    if (available < 0) return InventoryStatus.BACKORDER;

    if (this.isSlowMoving(item)) {
      return InventoryStatus.SLOW_MOVING;
    }

    const critical = item.criticalLevel ?? (raw['critical_level'] as number | undefined) ?? 0;
    const lowStock = item.lowStockLevel ?? (raw['low_stock_level'] as number | undefined) ?? 0;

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
