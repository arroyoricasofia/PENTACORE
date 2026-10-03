import { computed, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import {
  patchState,
  signalStore,
  withComputed,
  withMethods,
  withState,
  withHooks,
} from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { tapResponse } from '@ngrx/operators';
import { debounceTime, distinctUntilChanged, pipe, switchMap, tap } from 'rxjs';
import { InventoryApiService, CategorySummaryItem } from '../services/inventory-api';
import { AuthService } from '../../../core/services/auth-service';
import {
  Inventory,
  InventoryReportTime,
  InventoryStatus,
  Meta,
  ProductType,
} from '@pentacore/models';
import { InventoryIndexRequestRaw, InventoryUpdateThresholdRequest } from '@pentacore/validators';

export interface InventorySummary {
  inStock: number;
  inactive: number;
  critical: number;
  lowStock: number;
  backorder: number;
  needsFulfillment?: number;
  outOfStock: number;
  slowMoving: number;
}

export interface InventoryState {
  items: Inventory[];
  meta: Meta | null;
  summary: InventorySummary | null;
  loading: boolean;
  time: InventoryReportTime;
  warehouseId: string | null;
  query: string;
  category: number | null;
  subCategory: number | null;
  status: InventoryStatus[] | null;
  type: ProductType | null;
  date: Date | null;
  hasMovement: boolean;
  availableSnapshotDates: string[];
  loadingSnapshotDates: boolean;
  categorySummary: CategorySummaryItem[];
  loadingCategorySummary: boolean;
  categorySummaryCollapsed: boolean;
  page: number;
  pageSize: number;
  includeAll: boolean;
  error: string | null;
}

const initialState: InventoryState = {
  items: [],
  meta: null,
  summary: null,
  loading: false,
  warehouseId: null,
  time: InventoryReportTime.CLOSING,
  query: '',
  category: null,
  subCategory: null,
  status: null,
  type: null,
  date: null,
  hasMovement: false,
  availableSnapshotDates: [],
  loadingSnapshotDates: false,
  categorySummary: [],
  loadingCategorySummary: false,
  categorySummaryCollapsed: false,
  page: 1,
  pageSize: 10,
  includeAll: false,
  error: null,
};

export const InventoryStore = signalStore(
  withState<InventoryState>(initialState),

  withComputed(store => ({
    apiParams: computed(
      (): InventoryIndexRequestRaw => {
        const validStatuses = store
          .status()
          ?.filter(s => Boolean(s) && (s as unknown) !== 'null' && (s as unknown) !== 'undefined');
        return {
          page: store.page() ?? 1,
          query: store.query() || undefined,
          category: store.category() ?? undefined,
          time: store.time() ?? undefined,
          subCategory: store.subCategory() ?? undefined,
          status: validStatuses?.length ? validStatuses : undefined,
          type: store.type() ?? undefined,
          date: store.date() ?? undefined,
          has_movement: store.hasMovement() ? true : undefined,
          page_size: store.pageSize() ?? 10,
          include_all: store.includeAll(),
        };
      }
    ),

    loadParams: computed(() => {
      const validStatuses = store
        .status()
        ?.filter(s => Boolean(s) && (s as unknown) !== 'null' && (s as unknown) !== 'undefined');
      return {
        warehouseId: store.warehouseId(),
        params: {
          page: store.page() ?? 1,
          query: store.query() || undefined,
          category: store.category() ?? undefined,
          time: store.time() ?? undefined,
          subCategory: store.subCategory() ?? undefined,
          status: validStatuses?.length ? validStatuses : undefined,
          type: store.type() ?? undefined,
          date: store.date() ?? undefined,
          has_movement: store.hasMovement() ? true : undefined,
          page_size: store.pageSize() ?? 10,
          include_all: store.includeAll(),
        } satisfies InventoryIndexRequestRaw,
      };
    }),

    categorySummaryParams: computed(() => ({
      warehouseId: store.warehouseId(),
      params: {
        query: store.query() || undefined,
        type: store.type() ?? undefined,
        date: store.date() ?? undefined,
        has_movement: store.hasMovement() ? true : undefined,
      } satisfies Partial<InventoryIndexRequestRaw>,
    })),

    hasItems: computed(() => store.items().length > 0),
    isGlobalView: computed(() => !store.warehouseId() || store.warehouseId() === 'all'),
    totalRecords: computed(() => store.meta()?.total ?? 0),
    currentPage: computed(() => store.meta()?.currentPage ?? 1),
    lastPage: computed(() => store.meta()?.lastPage ?? 1),

    availableSnapshotDatesSet: computed(() => new Set(store.availableSnapshotDates())),
    hasSnapshotDates: computed(() => store.availableSnapshotDates().length > 0),
    earliestSnapshotDate: computed(() => {
      const dates = store.availableSnapshotDates();
      if (dates.length === 0) return null;
      const [y, m, d] = dates[0].split('-').map(Number);
      return new Date(y, m - 1, d);
    }),
    latestSnapshotDate: computed(() => {
      const dates = store.availableSnapshotDates();
      if (dates.length === 0) return null;
      const [y, m, d] = dates[dates.length - 1].split('-').map(Number);
      return new Date(y, m - 1, d);
    }),
    disabledSnapshotDates: computed(() => {
      const dates = store.availableSnapshotDates();
      if (dates.length === 0) return [];
      const [y1, m1, d1] = dates[0].split('-').map(Number);
      const min = new Date(y1, m1 - 1, d1);
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      yesterday.setHours(0, 0, 0, 0);

      const availableSet = new Set(dates);
      const disabled: Date[] = [];
      const current = new Date(min);

      while (current <= yesterday) {
        const year = current.getFullYear();
        const month = String(current.getMonth() + 1).padStart(2, '0');
        const day = String(current.getDate()).padStart(2, '0');
        const iso = `${year}-${month}-${day}`;
        if (!availableSet.has(iso)) {
          disabled.push(new Date(current.getFullYear(), current.getMonth(), current.getDate()));
        }
        current.setDate(current.getDate() + 1);
      }
      return disabled;
    }),
  })),

  withMethods((store, api = inject(InventoryApiService)) => ({
    setWarehouseId: (warehouseId: string | null) => patchState(store, { warehouseId, page: 1 }),

    setQuery: (query: string) => patchState(store, { query, page: 1 }),

    setCategory: (category: number | null) => patchState(store, { category, page: 1 }),

    setSubCategory: (subCategory: number | null) => patchState(store, { subCategory, page: 1 }),

    setStatus: (status: InventoryStatus[] | null) => patchState(store, { status, page: 1 }),

    setDate: (date: Date | null) => patchState(store, { date, page: 1 }),

    setHasMovement: (hasMovement: boolean) => patchState(store, { hasMovement, page: 1 }),

    setPage: (page: number) => patchState(store, { page }),

    setPageSize: (pageSize: number) => patchState(store, { pageSize, page: 1 }),

    setIncludeAll: (includeAll: boolean) => patchState(store, { includeAll, page: 1 }),

    resetFilters: () => patchState(store, { ...initialState }),

    patch: (state: Partial<InventoryState>) => patchState(store, state),

    load: rxMethod<{
      warehouseId: string | null;
      params: InventoryIndexRequestRaw;
      force?: boolean;
    }>(
      pipe(
        debounceTime(250),
        distinctUntilChanged(
          (a, b) => !a.force && !b.force && JSON.stringify(a) === JSON.stringify(b)
        ),
        tap(() => patchState(store, { loading: true, error: null })),
        switchMap(({ warehouseId, params }) =>
          api.getAll(warehouseId, params).pipe(
            tapResponse({
              next: response => {
                patchState(store, {
                  items: response.data,
                  meta: response.meta,
                  summary: response.summary as InventorySummary,
                  loading: false,
                });
              },
              error: (err: HttpErrorResponse) => {
                console.error('[InventoryStore] API error:', err);
                const msg = err.error?.message || err.message || 'Failed to load inventory records';
                patchState(store, { loading: false, error: msg });
              },
            })
          )
        )
      )
    ),

    updateThreshold: rxMethod<{
      warehouseId: string;
      variationId: number;
      payload: InventoryUpdateThresholdRequest;
      onSuccess?: () => void;
      onError?: (err: HttpErrorResponse) => void;
    }>(
      pipe(
        switchMap(({ warehouseId, variationId, payload, onSuccess, onError }) =>
          api.updateThreshold(warehouseId, variationId, payload).pipe(
            tapResponse({
              next: response => {
                patchState(store, state => ({
                  items: state.items.map(item =>
                    item.variationId === variationId
                      ? {
                          ...item,
                          criticalLevel: response.criticalLevel,
                          lowStockLevel: response.lowStockLevel,
                          bufferStock: response.bufferStock,
                        }
                      : item
                  ),
                }));
                onSuccess?.();
              },
              error: (err: HttpErrorResponse) => {
                console.error('[InventoryStore] failed to update threshold:', err);
                onError?.(err);
              },
            })
          )
        )
      )
    ),

    toggleAvailability: rxMethod<{
      warehouseId: string;
      variationId: number;
      onSuccess?: () => void;
      onError?: (err: HttpErrorResponse) => void;
    }>(
      pipe(
        switchMap(({ warehouseId, variationId, onSuccess, onError }) =>
          api.toggleAvailability(warehouseId, variationId).pipe(
            tapResponse({
              next: response => {
                patchState(store, state => ({
                  items: state.items.map(item =>
                    item.variationId === variationId
                      ? { ...item, isActive: response.isActive }
                      : item
                  ),
                }));
                onSuccess?.();
              },
              error: (err: HttpErrorResponse) => {
                console.error('[InventoryStore] failed to toggle availability:', err);
                onError?.(err);
              },
            })
          )
        )
      )
    ),

    updateSupplierStocks(variationId: number, totalSupplierStocks: number) {
      patchState(store, state => ({
        items: state.items.map(item => {
          const vId = item.variationId ?? item.variation?.id;
          if (vId === variationId) {
            return {
              ...item,
              supplierStocks: totalSupplierStocks,
              supplier_stocks: totalSupplierStocks,
            };
          }
          return item;
        }),
      }));
    },

    loadSnapshotDates: rxMethod<{ warehouseId: string | null }>(
      pipe(
        distinctUntilChanged((a, b) => a.warehouseId === b.warehouseId),
        tap(() => patchState(store, { loadingSnapshotDates: true })),
        switchMap(({ warehouseId }) =>
          api.getSnapshotDates(warehouseId).pipe(
            tapResponse({
              next: ({ dates }) => {
                patchState(store, {
                  availableSnapshotDates: dates,
                  loadingSnapshotDates: false,
                });
              },
              error: (err: HttpErrorResponse) => {
                console.error('[InventoryStore] failed to load snapshot dates:', err);
                patchState(store, {
                  availableSnapshotDates: [],
                  loadingSnapshotDates: false,
                });
              },
            })
          )
        )
      )
    ),

    toggleCategorySummaryCollapse: () =>
      patchState(store, state => ({
        categorySummaryCollapsed: !state.categorySummaryCollapsed,
      })),

    setCategorySummaryCollapsed: (categorySummaryCollapsed: boolean) =>
      patchState(store, { categorySummaryCollapsed }),

    loadCategorySummary: rxMethod<{
      warehouseId: string | null;
      params: Partial<InventoryIndexRequestRaw>;
    }>(
      pipe(
        debounceTime(300),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
        tap(() => patchState(store, { loadingCategorySummary: true })),
        switchMap(({ warehouseId, params }) =>
          api.getCategorySummary(warehouseId, params).pipe(
            tapResponse({
              next: data =>
                patchState(store, {
                  categorySummary: Array.isArray(data) ? data : [],
                  loadingCategorySummary: false,
                }),
              error: err => {
                console.error('[InventoryStore] failed to load category summary:', err);
                patchState(store, { categorySummary: [], loadingCategorySummary: false });
              },
            })
          )
        )
      )
    ),
  })),

  withHooks({
    onInit(store, auth = inject(AuthService)) {
      if (auth.isWarehouseRestricted() && !store.warehouseId()) {
        const allowed = auth.allowedWarehouseIds();
        if (allowed && allowed.length > 0) {
          patchState(store, { warehouseId: allowed[0] });
        }
      }

      store.load(store.loadParams);
      store.loadSnapshotDates(computed(() => ({ warehouseId: store.warehouseId() })));
      store.loadCategorySummary(store.categorySummaryParams);
    },
  })
);
