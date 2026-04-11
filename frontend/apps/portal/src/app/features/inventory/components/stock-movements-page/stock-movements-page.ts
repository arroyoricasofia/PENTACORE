import { Title } from '@angular/platform-browser';
import { Component, effect, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import {TableLazyLoadEvent, TableModule} from 'primeng/table';
import { DatePickerModule } from 'primeng/datepicker';
import { CheckboxModule } from 'primeng/checkbox';
import { InputTextModule } from 'primeng/inputtext';
import { TagModule } from 'primeng/tag';
import { SelectModule } from 'primeng/select';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { MessageModule } from 'primeng/message';
import { SkeletonModule } from 'primeng/skeleton';
import { DatePipe, NgClass, TitleCasePipe } from '@angular/common';
import { StockMovementStore } from '../../store/stock-movement.store';

@Component({
  selector: 'app-stock-movements-page',
  standalone: true,
  imports: [
    FormsModule,
    ButtonModule,
    InputGroupModule,
    InputGroupAddonModule,
    TableModule,
    DatePickerModule,
    CheckboxModule,
    InputTextModule,
    TagModule,
    SelectModule,
    ProgressSpinnerModule,
    MessageModule,
    SkeletonModule,
    DatePipe,
    NgClass,
    TitleCasePipe,
  ],
  providers: [StockMovementStore],
  templateUrl: './stock-movements-page.html',
  styleUrl: './stock-movements-page.scss',
})
export class StockMovementsPage implements OnInit {
  private titleService = inject(Title);

  readonly store = inject(StockMovementStore);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  // ── Search ─────────────────────────────────────────────────────
  searchQuery = '';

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
    this.titleService.setTitle('Stock Movements | Pentacore');
    // Read route query params to sync store state and local inputs
    this.route.queryParamMap.subscribe((params) => {
      const warehouseId = params.get('warehouse_id');
      const query = params.get('query') || '';
      const from = params.get('from');
      const to = params.get('to');
      const page = params.has('page') ? Number(params.get('page')) : 1;
      const pageSize = params.has('page_size') ? Number(params.get('page_size')) : 10;

      // Update UI Inputs
      this.searchQuery = query;
      this.startDate = from ? new Date(from) : null;
      this.endDate = to ? new Date(to) : null;

      // Update NgRx Store
      this.store.patch({
        warehouseId,
        query,
        fromDate: from,
        toDate: to,
        page,
        pageSize,
      });
    });
  }

  private updateRoute(queryParams: Partial<Record<'query' | 'page' | 'page_size' | 'from' | 'to' | 'warehouse_id', string | number | null>>): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
    });
  }

  // ── Search handler ─────────────────────────────────────────────
  onSearch(): void {
    this.updateRoute({ query: this.searchQuery || null, page: 1 });
  }

  onSearchClear(): void {
    this.searchQuery = '';
    this.updateRoute({ query: null, page: 1 });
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
}

