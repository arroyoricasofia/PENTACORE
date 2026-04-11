import { computed, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import {
  patchState,
  signalStore,
  withComputed,
  withMethods,
  withState,
} from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { tapResponse } from '@ngrx/operators';
import {
  debounceTime,
  distinctUntilChanged,
  pipe,
  switchMap,
  tap,
} from 'rxjs';
import { InventoryApiService } from '../services/inventory-api';
import { Meta, StockMovement } from '@pentacore/models';
import { StockMovementIndexRequestRaw } from '@pentacore/validators';

export interface StockMovementState {
  items: StockMovement[];
  meta: Meta | null;
  loading: boolean;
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

  withComputed((store) => ({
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

    hasItems: computed(() => store.items().length > 0),
    totalRecords: computed(() => store.meta()?.total ?? 0),
    currentPage: computed(() => store.meta()?.currentPage ?? 1),
    lastPage: computed(() => store.meta()?.lastPage ?? 1),
  })),

  withMethods((store, api = inject(InventoryApiService)) => ({
    setWarehouseId: (warehouseId: string | null) =>
      patchState(store, { warehouseId, page: 1 }),

    setQuery: (query: string) => patchState(store, { query, page: 1 }),

    setCategory: (category: number | null) =>
      patchState(store, { category, page: 1 }),

    setSubCategory: (subCategory: number | null) =>
      patchState(store, { subCategory, page: 1 }),

    setDateRange: (fromDate: string | null, toDate: string | null) =>
      patchState(store, { fromDate, toDate, page: 1 }),

    setPage: (page: number) => patchState(store, { page }),

    setPageSize: (pageSize: number) => patchState(store, { pageSize, page: 1 }),

    resetFilters: () => patchState(store, { ...initialState }),

    patch: (state: Partial<StockMovementState>) => patchState(store, state),

    load: rxMethod<StockMovementIndexRequestRaw>(
      pipe(
        debounceTime(250),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
        tap(() => patchState(store, { loading: true, error: null })),
        switchMap((params) =>
          api.getStockMovements(params).pipe(
            tapResponse({
              next: (response) => {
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
  }))
);
