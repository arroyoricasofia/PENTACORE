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
import { CouponApiService } from '../../../services/coupon-api';
import { Coupon, Meta } from '@pentacore/models';
import { PageRequest } from '@pentacore/validators';

export interface CouponState {
  items: Coupon[];
  meta: Meta | null;
  loading: boolean;
  query: string;
  page: number;
  pageSize: number;
  error: string | null;
}

const initialState: CouponState = {
  items: [],
  meta: null,
  loading: false,
  query: '',
  page: 1,
  pageSize: 20,
  error: null,
};

export const CouponStore = signalStore(
  withState<CouponState>(initialState),

  withComputed((store) => ({
    loadParams: computed((): PageRequest => ({
      page: store.page() ?? 1,
      pageSize: store.pageSize() ?? 20,
      query: store.query() || undefined,
    })),

    hasItems: computed(() => store.items().length > 0),
    totalRecords: computed(() => store.meta()?.total ?? 0),
    currentPage: computed(() => store.meta()?.currentPage ?? 1),
    lastPage: computed(() => store.meta()?.lastPage ?? 1),
  })),

  withMethods((store, api = inject(CouponApiService)) => ({
    setQuery: (query: string) => patchState(store, { query, page: 1 }),

    setPage: (page: number) => patchState(store, { page }),

    setPageSize: (pageSize: number) => patchState(store, { pageSize, page: 1 }),

    resetFilters: () => patchState(store, { ...initialState }),

    patch: (state: Partial<CouponState>) => patchState(store, state),

    load: rxMethod<PageRequest>(
      pipe(
        debounceTime(300),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
        tap(() => patchState(store, { loading: true, error: null })),
        switchMap((params) =>
          api.getAll(params).pipe(
            tapResponse({
              next: (response) => {
                patchState(store, {
                  items: response.coupons,
                  meta: response.meta,
                  loading: false,
                });
              },
              error: (err: HttpErrorResponse) => {
                console.error('[CouponStore] API error:', err);
                const msg = err.error?.message || err.message || 'Failed to load coupons';
                patchState(store, { loading: false, error: msg });
              },
            })
          )
        )
      )
    ),
  })),

  withMethods((store, api = inject(CouponApiService)) => ({
    delete: rxMethod<string | number>(
      pipe(
        switchMap((id) =>
          api.delete(id).pipe(
            tapResponse({
              next: () => {
                store.load(store.loadParams());
              },
              error: (err: HttpErrorResponse) => {
                console.error('[CouponStore] delete error:', err);
              },
            })
          )
        )
      )
    ),
  }))
);
