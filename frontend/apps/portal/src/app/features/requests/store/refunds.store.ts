import { computed, inject } from '@angular/core';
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
import {
  RefundsApiService,
  ConfirmReturnPayload,
  ConfirmPayoutPayload,
} from '../services/refunds-api.service';
import { RefundRequest, Meta, RefundRequestStatus, RefundType } from '@pentacore/models';

type LastAction = 'approve' | 'reject' | 'confirmReturn' | 'confirmPayout' | null;

interface RefundsState {
  refunds: RefundRequest[];
  selectedRefund: RefundRequest | null;
  meta: Meta | null;
  loading: boolean;
  error: string | null;
  query: string;
  status: RefundRequestStatus[];
  type: RefundType | null;
  from: string | null;
  to: string | null;
  page: number;
  pageSize: number;
  lastAction: LastAction;
}

const initialState: RefundsState = {
  refunds: [],
  selectedRefund: null,
  meta: null,
  loading: false,
  error: null,
  query: '',
  status: [],
  type: null,
  from: null,
  to: null,
  page: 1,
  pageSize: 10,
  lastAction: null,
};

export const RefundsStore = signalStore(
  withState<RefundsState>(initialState),

  withComputed(store => ({
    apiParams: computed(() => ({
      page: store.page(),
      query: store.query() || undefined,
      status: store.status().length > 0 ? store.status() : undefined,
      type: store.type() || undefined,
      from: store.from() || undefined,
      to: store.to() || undefined,
      page_size: store.pageSize(),
    })),

    totalRecords: computed(() => store.meta()?.total ?? 0),
  })),

  withMethods((store, api = inject(RefundsApiService)) => ({
    setQuery: (query: string) => patchState(store, { query, page: 1 }),
    setStatus: (status: RefundRequestStatus[]) => patchState(store, { status, page: 1 }),
    setType: (type: RefundType | null) => patchState(store, { type, page: 1 }),
    setFrom: (from: string | null) => patchState(store, { from, page: 1 }),
    setTo: (to: string | null) => patchState(store, { to, page: 1 }),
    setPage: (page: number) => patchState(store, { page }),
    setPageSize: (pageSize: number) => patchState(store, { pageSize, page: 1 }),
    clearError: () => patchState(store, { error: null }),
    clearLastAction: () => patchState(store, { lastAction: null }),
    clearFilters: () =>
      patchState(store, {
        query: '',
        status: [],
        type: null,
        from: null,
        to: null,
        page: 1,
      }),

    loadAll: rxMethod<{
      page: number;
      query?: string;
      status?: RefundRequestStatus[];
      type?: RefundType;
      from?: string;
      to?: string;
      page_size: number;
    }>(
      pipe(
        debounceTime(300),
        distinctUntilChanged((prev, curr) => JSON.stringify(prev) === JSON.stringify(curr)),
        tap(() => patchState(store, { loading: true, error: null, lastAction: null })),
        switchMap(params =>
          api.getAll(params).pipe(
            tapResponse({
              next: response => {
                patchState(store, {
                  refunds: response.refunds,
                  meta: response.meta,
                  loading: false,
                });
              },
              error: (err: { message?: string }) => {
                patchState(store, {
                  loading: false,
                  error: err.message || 'Failed to load refund requests',
                });
              },
            })
          )
        )
      )
    ),

    refresh: rxMethod<void>(
      pipe(
        tap(() => patchState(store, { loading: true, error: null, lastAction: null })),
        switchMap(() =>
          api.getAll(store.apiParams()).pipe(
            tapResponse({
              next: response => {
                patchState(store, {
                  refunds: response.refunds,
                  meta: response.meta,
                  loading: false,
                });
              },
              error: (err: { message?: string }) => {
                patchState(store, {
                  loading: false,
                  error: err.message || 'Failed to refresh refund requests',
                });
              },
            })
          )
        )
      )
    ),

    loadById: rxMethod<number>(
      pipe(
        tap(() => patchState(store, { loading: true, error: null, lastAction: null })),
        switchMap(id =>
          api.get(id).pipe(
            tapResponse({
              next: response => {
                patchState(store, {
                  selectedRefund: response.data,
                  loading: false,
                });
              },
              error: (err: { message?: string }) => {
                patchState(store, {
                  loading: false,
                  error: err.message || 'Failed to load refund request details',
                });
              },
            })
          )
        )
      )
    ),

    approve: rxMethod<{ id: number; refundMethod?: string; totalRefund?: number }>(
      pipe(
        tap(() => patchState(store, { loading: true, error: null, lastAction: null })),
        switchMap(({ id, refundMethod, totalRefund }) =>
          api.approve(id, { refundMethod, totalRefund }).pipe(
            tapResponse({
              next: response => {
                patchState(store, state => ({
                  refunds: state.refunds.map(r =>
                    r.id === response.data.id ? { ...r, ...response.data } : r
                  ),
                  selectedRefund: state.selectedRefund
                    ? { ...state.selectedRefund, ...response.data }
                    : response.data,
                  loading: false,
                  lastAction: 'approve' as const,
                }));
              },
              error: (err: { message?: string }) => {
                patchState(store, {
                  loading: false,
                  error: err.message || 'Failed to approve refund request',
                  lastAction: null,
                });
              },
            })
          )
        )
      )
    ),

    reject: rxMethod<{ id: number; reason?: string }>(
      pipe(
        tap(() => patchState(store, { loading: true, error: null, lastAction: null })),
        switchMap(({ id, reason }) =>
          api.reject(id, { reason }).pipe(
            tapResponse({
              next: response => {
                patchState(store, state => ({
                  refunds: state.refunds.map(r =>
                    r.id === response.data.id ? { ...r, ...response.data } : r
                  ),
                  selectedRefund: state.selectedRefund
                    ? { ...state.selectedRefund, ...response.data }
                    : response.data,
                  loading: false,
                  lastAction: 'reject' as const,
                }));
              },
              error: (err: { message?: string }) => {
                patchState(store, {
                  loading: false,
                  error: err.message || 'Failed to reject refund request',
                  lastAction: null,
                });
              },
            })
          )
        )
      )
    ),

    confirmReturn: rxMethod<{ id: number; payload: ConfirmReturnPayload }>(
      pipe(
        tap(() => patchState(store, { loading: true, error: null, lastAction: null })),
        switchMap(({ id, payload }) =>
          api.confirmReturn(id, payload).pipe(
            tapResponse({
              next: response => {
                patchState(store, state => ({
                  refunds: state.refunds.map(r =>
                    r.id === response.data.id ? { ...r, ...response.data } : r
                  ),
                  selectedRefund: state.selectedRefund
                    ? { ...state.selectedRefund, ...response.data }
                    : response.data,
                  loading: false,
                  lastAction: 'confirmReturn' as const,
                }));
              },
              error: (err: { message?: string }) => {
                patchState(store, {
                  loading: false,
                  error: err.message || 'Failed to confirm return for refund request',
                  lastAction: null,
                });
              },
            })
          )
        )
      )
    ),

    confirmPayout: rxMethod<{ id: number; payload: ConfirmPayoutPayload }>(
      pipe(
        tap(() => patchState(store, { loading: true, error: null, lastAction: null })),
        switchMap(({ id, payload }) =>
          api.confirmPayout(id, payload).pipe(
            tapResponse({
              next: response => {
                patchState(store, state => ({
                  refunds: state.refunds.map(r =>
                    r.id === response.data.id ? { ...r, ...response.data } : r
                  ),
                  selectedRefund: state.selectedRefund
                    ? { ...state.selectedRefund, ...response.data }
                    : response.data,
                  loading: false,
                  lastAction: 'confirmPayout' as const,
                }));
              },
              error: (err: { message?: string }) => {
                patchState(store, {
                  loading: false,
                  error: err.message || 'Failed to confirm payout for refund request',
                  lastAction: null,
                });
              },
            })
          )
        )
      )
    ),

    markAsUnderReview: rxMethod<number>(
      pipe(
        switchMap(id =>
          api.markAsUnderReview(id).pipe(
            tapResponse({
              next: response => {
                patchState(store, state => ({
                  refunds: state.refunds.map(r =>
                    r.id === response.data.id ? { ...r, ...response.data } : r
                  ),
                  selectedRefund: state.selectedRefund
                    ? { ...state.selectedRefund, ...response.data }
                    : response.data,
                }));
              },
              error: (err: { message?: string }) => {
                patchState(store, {
                  error: err.message || 'Failed to mark refund request as under review',
                });
              },
            })
          )
        )
      )
    ),
  })),
  withHooks({
    onInit(store) {
      store.loadAll(store.apiParams);
    },
  })
);
