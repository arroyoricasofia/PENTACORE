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
  pipe,
  switchMap,
  tap,
} from 'rxjs';
import { ProductApiService } from '../services/product-api';
import {Product, Meta, ProductStatus} from '@pentacore/models';
import { ProductIndexParamsRaw } from '@pentacore/validators';

interface ProductsState {
  products: Product[];
  meta: Meta | null;
  loading: boolean;
  // filter params — mirror ProductIndexParamsRaw
  query: string;
  category: string | null;
  subCategory: string | null;
  status: ProductStatus[];
  page: number;
  pageSize: number;
}

const initialState: ProductsState = {
  products: [],
  meta: null,
  loading: false,
  query: '',
  category: null,
  subCategory: null,
  status: [],
  page: 1,
  pageSize: 10,
};

export const ProductsStore = signalStore(
  withState<ProductsState>(initialState),

  withComputed((store) => ({
    apiParams: computed((): ProductIndexParamsRaw => ({
      page: store.page() ?? 1,
      query: store.query() || undefined,
      category: store.category() ?? undefined,
      sub_category: store.subCategory() ?? undefined,
      status: store.status()?.length ? store.status() : undefined,
      page_size: store.pageSize() ?? 10,
    })),

    hasProducts: computed(() => store.products().length > 0),
    totalRecords: computed(() => store.meta()?.total ?? 0),
    currentPage: computed(() => store.meta()?.currentPage ?? 1),
    lastPage: computed(() => store.meta()?.lastPage ?? 1),
  })),

  withMethods((store, api = inject(ProductApiService)) => ({
    setQuery: (query: string) => patchState(store, { query, page: 1 }),
    setCategory: (category: string | null) => patchState(store, { category, subCategory: null, page: 1 }),
    setSubCategory: (subCategory: string | null) => patchState(store, { subCategory, page: 1 }),
    setStatus: (status: ProductStatus[]) => patchState(store, { status: status ?? [], page: 1 }),
    setPage: (page: number) => patchState(store, { page }),
    setPageSize: (pageSize: number) => patchState(store, { pageSize, page: 1 }),
    resetFilters: () => patchState(store, { ...initialState }),
    removeProduct: (id: number) =>
      api.delete(id).pipe(
        tap(() => patchState(store, { loading: true })),
        switchMap(() => api.getAll(store.apiParams())),
      ).subscribe({
        next: (response) => patchState(store, { products: response.products, meta: response.meta, loading: false }),
        error: (err) => {
          console.error('[ProductsStore] delete error:', err);
          patchState(store, { loading: false });
        },
      }),

    load: rxMethod<ProductIndexParamsRaw>(
      pipe(
        tap((params) => console.log('[ProductsStore] load received:', params)),
        debounceTime(250),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
        tap((params) => {
          console.log('[ProductsStore] calling API with:', params);
          patchState(store, { loading: true });
        }),
        switchMap((params) =>
          api.getAll(params).pipe(
            tapResponse({
              next: (response) => {
                console.log('[ProductsStore] API response:', response);
                patchState(store, { products: response.products, meta: response.meta, loading: false });
              },
              error: (err) => {
                console.error('[ProductsStore] API error:', err);
                patchState(store, { loading: false });
              },
            })
          )
        )
      )
    ),
  }))
);
