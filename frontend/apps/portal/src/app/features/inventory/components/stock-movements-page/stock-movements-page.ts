import { Title } from '@angular/platform-browser';
import { Component, effect, inject, OnInit, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { DatePickerModule } from 'primeng/datepicker';
import { CheckboxModule } from 'primeng/checkbox';
import { TagModule } from 'primeng/tag';
import { SelectModule } from 'primeng/select';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { MessageModule } from 'primeng/message';
import { SkeletonModule } from 'primeng/skeleton';
import { TooltipModule } from 'primeng/tooltip';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputTextModule } from 'primeng/inputtext';
import { DatePipe, NgClass, TitleCasePipe } from '@angular/common';
import { Subject, Subscription } from 'rxjs';
import { debounceTime } from 'rxjs/operators';
import { StockMovementStore } from '../../store/stock-movement.store';
import { AuthService } from '../../../../core/services/auth-service';
import { PermissionAction, StockMovement } from '@pentacore/models';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-stock-movements-page',
  standalone: true,
  imports: [
    FormsModule,
    ButtonModule,
    TableModule,
    DatePickerModule,
    CheckboxModule,
    TagModule,
    SelectModule,
    ProgressSpinnerModule,
    MessageModule,
    SkeletonModule,
    TooltipModule,
    InputGroupModule,
    InputGroupAddonModule,
    InputTextModule,
    DatePipe,
    NgClass,
    TitleCasePipe,
  ],
  templateUrl: './stock-movements-page.html',
  styleUrl: './stock-movements-page.scss',
})
export class StockMovementsPage implements OnInit, OnDestroy {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);

  readonly store = inject(StockMovementStore);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;

  // ── Search ─────────────────────────────────────────────────────
  searchQuery = '';
  private searchSubject = new Subject<void>();
  private searchSub?: Subscription;

  // ── Date range ─────────────────────────────────────────────────
  startDate: Date | null = null;
  endDate: Date | null = null;
  useCurrentDateAsEnd = false;

  constructor() {
    // React to store parameter changes to fetch data
    effect(() => {
      this.store.load(this.store.apiParams());
    });
  }

  ngOnInit(): void {
    this.titleService.setTitle(`Stock Movements | ${this.brandThemeService.companyName()}`);

    this.searchSub = this.searchSubject.pipe(debounceTime(300)).subscribe(() => {
      this.updateRoute({ query: this.searchQuery.trim() || null, page: 1 });
    });

    // Read route query params to sync store state and local inputs
    this.route.queryParamMap.subscribe(params => {
      const warehouseId = params.get('warehouse_id');
      const from = params.get('from');
      const to = params.get('to');
      const query = params.get('query') ?? '';
      const page = params.has('page') ? Number(params.get('page')) : 1;
      const pageSize = params.has('page_size') ? Number(params.get('page_size')) : 10;

      // Update UI Inputs
      this.startDate = from ? new Date(from) : null;
      this.endDate = to ? new Date(to) : null;
      this.searchQuery = query;

      // Update NgRx Store
      this.store.patch({
        warehouseId,
        fromDate: from,
        toDate: to,
        query,
        page,
        pageSize,
      });
    });
  }

  ngOnDestroy(): void {
    this.searchSub?.unsubscribe();
  }

  onSearchInput(): void {
    this.searchSubject.next();
  }

  onSearchClear(): void {
    this.searchQuery = '';
    this.updateRoute({ query: null, page: 1 });
  }

  private updateRoute(
    queryParams: Partial<
      Record<'page' | 'page_size' | 'from' | 'to' | 'warehouse_id' | 'query', string | number | null>
    >
  ): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
    });
  }

  // ── Date filter ────────────────────────────────────────────────
  applyDateFilter(): void {
    const from = this.startDate ? this.startDate.toISOString() : null;
    let to = null;

    if (this.useCurrentDateAsEnd) {
      to = new Date().toISOString();
    } else if (this.endDate) {
      to = this.endDate.toISOString();
    }

    this.updateRoute({ from, to, page: 1 });
  }

  clearDateFilter(): void {
    this.startDate = null;
    this.endDate = null;
    this.useCurrentDateAsEnd = false;
    this.updateRoute({ from: null, to: null, page: 1 });
  }

  // ── Pagination ─────────────────────────────────────────────────
  onPageChange(event: TableLazyLoadEvent): void {
    const first = event.first ?? 0;
    const rows = event.rows ?? this.store.pageSize();
    const page = Math.floor(first / rows) + 1;
    this.updateRoute({ page, page_size: rows });
  }

  getDifferenceClass(quantity: number): string {
    if (quantity > 0) return 'positive-diff';
    if (quantity < 0) return 'negative-diff';
    return '';
  }

  formatDifference(quantity: number): string {
    return quantity > 0 ? `+${quantity}` : `${quantity}`;
  }

  viewOrderHistory(movement: StockMovement): void {
    if (movement.referenceId) {
      this.router.navigate(['/orders', movement.referenceId]);
    }
  }
}

