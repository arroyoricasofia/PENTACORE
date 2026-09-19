import { computed, inject, Injector } from '@angular/core';
import {
  patchState,
  signalStore,
  withComputed,
  withHooks,
  withMethods,
  withState,
} from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { tapResponse } from '@ngrx/operators';
import { distinctUntilChanged, pipe, switchMap, tap, timer } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { ShopApi } from '../services/shop-api';
import { Product, Meta, ProductStatus, ProductType } from '@pentacore/models';
import { ProductIndexParamsRaw } from '@pentacore/validators';
import { RateLimitService } from '../../../core/services/rate-limit.service';

export interface ProductsState {
  products: Product[];
  meta: Meta | null;
  loading: boolean;
  error: string | null;
  rateLimitedUntil: Date | null;
  query: string;
  category: string | null;
  subCategory: string | null;
  page: number;
  pageSize: number;
  status: ProductStatus[];
  isAppending: boolean;
  initialized: boolean;
}

const initialState: ProductsState = {
  products: [],
  meta: null,
  loading: true,
  error: null,
  rateLimitedUntil: null,
  query: '',
  category: null,
  subCategory: null,
  page: 1,
  pageSize: 10,
  status: [] as ProductStatus[],
  isAppending: false,
  initialized: false,
};

export const ProductsStore = signalStore(
  { providedIn: 'root' },
  withState<ProductsState>(initialState),

  withComputed(store => ({
    apiParams: computed(
      (): ProductIndexParamsRaw => ({
        page: store.page() ?? 1,
        query: store.query() || undefined,
        category: store.category() ?? undefined,
        sub_category: store.subCategory() ?? undefined,
        page_size: store.pageSize() ?? 10,
        status: store.status()?.length ? store.status() : undefined,
      })
    ),

    hasProducts: computed(() => store.products().length > 0),
    totalRecords: computed(() => store.meta()?.total ?? 0),
    // Treat null/undefined type as fast moving (in-stock, on-shelf items)
    fastProducts: computed(() =>
      store.products().filter(p => p.type == null || p.type === ProductType.FAST)
    ),
    slowProducts: computed(() => store.products().filter(p => p.type === ProductType.SLOW)),

    isRateLimited: computed(() => {
      const until = store.rateLimitedUntil();
      return until !== null && until > new Date();
    }),
  })),

  withComputed(store => ({
    loadTrigger: computed(() => ({
      params: store.apiParams(),
    })),
  })),

  withMethods(
    (
      store,
      api = inject(ShopApi),
      rateLimitService = inject(RateLimitService),
      injector = inject(Injector)
    ) => ({
      setQuery: (query: string) => patchState(store, { query, page: 1 }),
      setCategory: (category: string | null) =>
        patchState(store, { category, subCategory: null, page: 1 }),
      setSubCategory: (subCategory: string | null) => patchState(store, { subCategory, page: 1 }),
      setPage: (page: number) => patchState(store, { page }),
      setPageSize: (pageSize: number) => patchState(store, { pageSize, page: 1 }),
      loadMore: () => {
        const currentPage = store.page();
        const lastPage = store.meta()?.lastPage ?? 1;
        if (currentPage < lastPage && !store.loading()) {
          patchState(store, { page: currentPage + 1, isAppending: true });
        }
      },
      resetFilters: () => patchState(store, { ...initialState }),

      load: rxMethod<{ params: ProductIndexParamsRaw }>(
        pipe(
          distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
          tap(() => patchState(store, { loading: true, error: null })),
          switchMap(({ params }) =>
            api.getAll(params).pipe(
              tapResponse({
                next: response => {
                  const products = store.isAppending()
                    ? [...store.products(), ...(response.products ?? [])]
                    : (response.products ?? []);

                  patchState(store, {
                    products,
                    meta: response.meta,
                    loading: false,
                    isAppending: false,
                    initialized: true,
                    error: null,
                    rateLimitedUntil: null,
                  });
                },
                error: (err: HttpErrorResponse) => {
                  if (err.status === 429) {
                    const until = rateLimitService.rateLimitedUntil();
                    patchState(store, {
                      loading: false,
                      initialized: true,
                      rateLimitedUntil: until,
                    });
                  } else {
                    console.error('[ProductsStore] API error:', err);
                    patchState(store, {
                      loading: false,
                      initialized: true,
                      error: 'Failed to load products. Please try again.',
                    });
                  }
                },
              })
            )
          )
        ),
        { injector }
      ),

      scheduleRetry: rxMethod<number>(
        pipe(
          switchMap(retryAfterMs =>
            timer(retryAfterMs).pipe(
              tap(() => {
                patchState(store, { rateLimitedUntil: null });
              })
            )
          )
        ),
        { injector }
      ),
    })
  ),
  withHooks({
    onInit(store) {
      store.load(store.loadTrigger);
    },
  })
);
