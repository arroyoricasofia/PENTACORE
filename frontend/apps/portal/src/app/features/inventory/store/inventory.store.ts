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
import { InventoryApiService } from '../services/inventory-api';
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
          page_size: store.pageSize() ?? 10,
          include_all: store.includeAll(),
        } satisfies InventoryIndexRequestRaw,
      };
    }),

    hasItems: computed(() => store.items().length > 0),
    isGlobalView: computed(() => !store.warehouseId() || store.warehouseId() === 'all'),
    totalRecords: computed(() => store.meta()?.total ?? 0),
    currentPage: computed(() => store.meta()?.currentPage ?? 1),
    lastPage: computed(() => store.meta()?.lastPage ?? 1),
  })),

  withMethods((store, api = inject(InventoryApiService)) => ({
    setWarehouseId: (warehouseId: string | null) => patchState(store, { warehouseId, page: 1 }),

    setQuery: (query: string) => patchState(store, { query, page: 1 }),

    setCategory: (category: number | null) => patchState(store, { category, page: 1 }),

    setSubCategory: (subCategory: number | null) => patchState(store, { subCategory, page: 1 }),

    setStatus: (status: InventoryStatus[] | null) => patchState(store, { status, page: 1 }),

    setDate: (date: Date | null) => patchState(store, { date, page: 1 }),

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
  })),

  withHooks({
    onInit(store, auth = inject(AuthService)) {
      if (auth.isWarehouseRestricted() && !store.warehouseId()) {
        const allowed = auth.allowedWarehouseIds();
        if (allowed && allowed.length > 0) {
          patchState(store, { warehouseId: allowed[0] });
        }
      }
    },
  })
);
