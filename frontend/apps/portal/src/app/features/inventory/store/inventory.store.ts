import { computed, inject } from '@angular/core';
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
  filter,
  pipe,
  switchMap,
  tap,
} from 'rxjs';
import { InventoryApiService } from '../services/inventory-api';
import { Inventory, InventoryStatus, Meta } from '@pentacore/models';
import { InventoryIndexRequestRaw } from '@pentacore/validators';

export interface InventorySummary {
  active: number;
  inactive: number;
  critical: number;
  lowStock: number;
  outOfStock: number;
}

export interface InventoryState {
  items: Inventory[];
  meta: Meta | null;
  summary: InventorySummary | null;
  loading: boolean;
  // filter params
  warehouseId: string | null;
  query: string;
  category: number | null;
  subCategory: number | null;
  status: InventoryStatus[] | null;
  date: Date | null;
  page: number;
  pageSize: number;
}

const initialState: InventoryState = {
  items: [],
  meta: null,
  summary: null,
  loading: false,
  warehouseId: null,
  query: '',
  category: null,
  subCategory: null,
  status: null,
  date: null,
  page: 1,
  pageSize: 10,
};

export const InventoryStore = signalStore(
  withState<InventoryState>(initialState),

  withComputed((store) => ({
    apiParams: computed((): InventoryIndexRequestRaw => ({
      page: store.page() ?? 1,
      query: store.query() || undefined,
      category: store.category() ?? undefined,
      subCategory: store.subCategory() ?? undefined,
      status: store.status()?.length ? store.status()! : undefined,
      date: store.date() ?? undefined,
      page_size: store.pageSize() ?? 10,
    })),

    loadParams: computed(() => ({
      warehouseId: store.warehouseId() ?? '',
      params: {
        page: store.page() ?? 1,
        query: store.query() || undefined,
        category: store.category() ?? undefined,
        subCategory: store.subCategory() ?? undefined,
        status: store.status()?.length ? store.status()! : undefined,
        date: store.date() ?? undefined,
        page_size: store.pageSize() ?? 10,
      } satisfies InventoryIndexRequestRaw,
    })),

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

    setStatus: (status: InventoryStatus[] | null) =>
      patchState(store, { status, page: 1 }),

    setDate: (date: Date | null) => patchState(store, { date, page: 1 }),

    setPage: (page: number) => patchState(store, { page }),

    setPageSize: (pageSize: number) => patchState(store, { pageSize, page: 1 }),

    resetFilters: () => patchState(store, { ...initialState }),

    patch: (state: Partial<InventoryState>) => patchState(store, state),

    load: rxMethod<{ warehouseId: string; params: InventoryIndexRequestRaw }>(
      pipe(
        filter(({ warehouseId }) => !!warehouseId),
        debounceTime(250),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
        tap(() => patchState(store, { loading: true })),
        switchMap(({ warehouseId, params }) =>
          api.getAll(warehouseId, params).pipe(
            tapResponse({
              next: (response) => {
                patchState(store, {
                  items: response.data,
                  meta: response.meta,
                  summary: response.summary,
                  loading: false,
                });
              },
              error: (err) => {
                console.error('[InventoryStore] API error:', err);
                patchState(store, { loading: false });
              },
            })
          )
        )
      )
    ),
  }))
);
