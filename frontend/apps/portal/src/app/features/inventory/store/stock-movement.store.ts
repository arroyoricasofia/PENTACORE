import { computed, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { tapResponse } from '@ngrx/operators';
import { debounceTime, distinctUntilChanged, pipe, switchMap, tap } from 'rxjs';
import { InventoryApiService } from '../services/inventory-api';
import { InventoryReportsApiService } from '../services/inventory-reports-api';
import {
  Meta,
  StockMovement,
  StockMovementReportTotals,
  StockMovementTypeBreakdownItem,
  StockMovementCategoryBreakdownItem,
} from '@pentacore/models';
import { StockMovementIndexRequestRaw, StockMovementReportParamsRaw } from '@pentacore/validators';

export interface StockMovementState {
  items: StockMovement[];
  meta: Meta | null;
  loading: boolean;
  // Summary totals & breakdowns
  summary: StockMovementReportTotals | null;
  breakdown: StockMovementTypeBreakdownItem[];
  categoryBreakdown: StockMovementCategoryBreakdownItem[];
  loadingSummary: boolean;
  summaryCollapsed: boolean;
  // filter params
  warehouseId: string | null;
  query: string;
  category: number | null;
  subCategory: number | null;
  fromDate: string | null;
  toDate: string | null;
  page: number;
  pageSize: number;
  error: string | null;
}

const initialState: StockMovementState = {
  items: [],
  meta: null,
  loading: false,
  summary: null,
  breakdown: [],
  categoryBreakdown: [],
  loadingSummary: false,
  summaryCollapsed: false,
  warehouseId: null,
  query: '',
  category: null,
  subCategory: null,
  fromDate: null,
  toDate: null,
  page: 1,
  pageSize: 10,
  error: null,
};

export const StockMovementStore = signalStore(
  withState<StockMovementState>(initialState),

  withComputed(store => ({
    apiParams: computed((): StockMovementIndexRequestRaw => {
      const params: StockMovementIndexRequestRaw = {
        page: store.page() ?? 1,
        page_size: store.pageSize() ?? 10,
      };
      if (store.warehouseId()) params.warehouse_id = store.warehouseId()!;
      if (store.query()) params.query = store.query();
      if (store.category()) params.category = store.category()!;
      if (store.subCategory()) params.sub_category = store.subCategory()!;
      if (store.fromDate() || store.toDate()) {
        params.date = {
          fromDate: store.fromDate() ? new Date(store.fromDate()!) : undefined,
          toDate: store.toDate() ? new Date(store.toDate()!) : undefined,
        };
      }
      return params;
    }),

    summaryParams: computed((): Partial<StockMovementReportParamsRaw> => {
      const whId = store.warehouseId();
      const params: Partial<StockMovementReportParamsRaw> = {
        warehouseId: (whId && whId !== 'all' ? whId : 'all') as StockMovementReportParamsRaw['warehouseId'],
        preset: store.fromDate() || store.toDate() ? 'custom' : 'today',
        search: store.query() || undefined,
        categoryId: store.category() ?? undefined,
        subCategoryId: store.subCategory() ?? undefined,
        page: 1,
        limit: 50,
      };
      if (store.fromDate()) params.startDate = store.fromDate()!;
      if (store.toDate()) params.endDate = store.toDate()!;
      return params;
    }),

    hasItems: computed(() => store.items().length > 0),
    totalRecords: computed(() => store.meta()?.total ?? 0),
    currentPage: computed(() => store.meta()?.currentPage ?? 1),
    lastPage: computed(() => store.meta()?.lastPage ?? 1),
  })),

  withMethods((
    store,
    api = inject(InventoryApiService),
    reportsApi = inject(InventoryReportsApiService)
  ) => ({
    setWarehouseId: (warehouseId: string | null) => patchState(store, { warehouseId, page: 1 }),

    setQuery: (query: string) => patchState(store, { query, page: 1 }),

    setCategory: (category: number | null) => patchState(store, { category, page: 1 }),

    setSubCategory: (subCategory: number | null) => patchState(store, { subCategory, page: 1 }),

    setDateRange: (fromDate: string | null, toDate: string | null) =>
      patchState(store, { fromDate, toDate, page: 1 }),

    setPage: (page: number) => patchState(store, { page }),

    setPageSize: (pageSize: number) => patchState(store, { pageSize, page: 1 }),

    resetFilters: () => patchState(store, { ...initialState }),

    patch: (state: Partial<StockMovementState>) => patchState(store, state),

    toggleSummaryCollapse: () =>
      patchState(store, state => ({ summaryCollapsed: !state.summaryCollapsed })),

    load: rxMethod<StockMovementIndexRequestRaw>(
      pipe(
        debounceTime(250),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
        tap(() => patchState(store, { loading: true, error: null })),
        switchMap(params =>
          api.getStockMovements(params).pipe(
            tapResponse({
              next: response => {
                patchState(store, {
                  items: response.data,
                  meta: response.meta,
                  loading: false,
                });
              },
              error: (err: HttpErrorResponse) => {
                console.error('[StockMovementStore] API error:', err);
                const msg = err.error?.message || err.message || 'Failed to load stock movements';
                patchState(store, { loading: false, error: msg });
              },
            })
          )
        )
      )
    ),

    loadSummary: rxMethod<Partial<StockMovementReportParamsRaw>>(
      pipe(
        debounceTime(300),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
        tap(() => patchState(store, { loadingSummary: true })),
        switchMap(params =>
          reportsApi.getMovementSummary(params).pipe(
            tapResponse({
              next: response => {
                patchState(store, {
                  summary: response.totals,
                  breakdown: response.breakdownByType || [],
                  categoryBreakdown: response.categoryBreakdown || [],
                  loadingSummary: false,
                });
              },
              error: (err: HttpErrorResponse) => {
                console.error('[StockMovementStore] Failed to load movement summary:', err);
                patchState(store, {
                  summary: null,
                  breakdown: [],
                  categoryBreakdown: [],
                  loadingSummary: false,
                });
              },
            })
          )
        )
      )
    ),
  }))
);


