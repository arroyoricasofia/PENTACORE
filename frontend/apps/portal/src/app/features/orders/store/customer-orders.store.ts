import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { tapResponse } from '@ngrx/operators';
import { debounceTime, pipe, switchMap, tap } from 'rxjs';
import { CustomerOrdersApiService } from '../services/customer-orders-api';
import { CustomerOrder, Meta, CustomerOrderStatus } from '@pentacore/models';
import { CustomerOrderUpdateRequest } from '@pentacore/validators';

interface CustomerOrdersState {
  orders: CustomerOrder[];
  meta: Meta | null;
  loading: boolean;
  error: string | null;
  search: string;
  status: CustomerOrderStatus | CustomerOrderStatus[] | null;
  statusGroup: string | null;
  warehouseId: string | null;
  userId: string | null;
  agentId: string | null;
  from: Date | null;
  to: Date | null;
  page: number;
  pageSize: number;
}

const initialState: CustomerOrdersState = {
  orders: [],
  meta: null,
  loading: false,
  error: null,
  search: '',
  status: null,
  statusGroup: 'all',
  warehouseId: null,
  userId: null,
  agentId: null,
  from: null,
  to: null,
  page: 1,
  pageSize: 20,
};

export const CustomerOrdersStore = signalStore(
  { providedIn: 'root' },
  withState<CustomerOrdersState>(initialState),

  withComputed(store => ({
    apiParams: computed(() => ({
      page: store.page(),
      status: store.status() || undefined,
      warehouseId: store.warehouseId() || undefined,
      userId: store.userId() || undefined,
      agentId: store.agentId() || undefined,
      search: store.search() || undefined,
      from: store.from() || undefined,
      to: store.to() || undefined,
      // Note: Backend seems to only handle 'page', not 'page_size' in the validator for index.
      // But adding it just in case or for future implementation.
    })),

    totalRecords: computed(() => store.meta()?.total ?? 0),
    currentPage: computed(() => store.meta()?.currentPage ?? 1),
    lastPage: computed(() => store.meta()?.lastPage ?? 1),
  })),

  withMethods((store, api = inject(CustomerOrdersApiService)) => ({
    setSearch: (search: string) => patchState(store, { search, page: 1 }),
    setStatus: (status: CustomerOrderStatus | CustomerOrderStatus[] | null) =>
      patchState(store, { status, page: 1 }),
    setStatusGroup: (statusGroup: string | null, statuses: CustomerOrderStatus[] | null) =>
      patchState(store, { statusGroup, status: statuses, page: 1 }),
    setWarehouseId: (warehouseId: string | null) => patchState(store, { warehouseId, page: 1 }),
    setUserId: (userId: string | null) => patchState(store, { userId, page: 1 }),
    setAgentId: (agentId: string | null) => patchState(store, { agentId, page: 1 }),
    setFrom: (from: Date | null) => patchState(store, { from, page: 1 }),
    setTo: (to: Date | null) => patchState(store, { to, page: 1 }),
    setPage: (page: number) => patchState(store, { page }),
    setPageSize: (pageSize: number) => patchState(store, { pageSize, page: 1 }),
    resetFilters: () => patchState(store, { ...initialState }),

    load: rxMethod<void>(
      pipe(
        debounceTime(250),
        tap(() => patchState(store, { loading: true, error: null })),
        switchMap(() =>
          api.getAll(store.apiParams()).pipe(
            tapResponse({
              next: response => {
                patchState(store, {
                  orders: response.data,
                  meta: response.meta,
                  loading: false,
                });
              },
              error: (err: unknown) => {
                console.error('[CustomerOrdersStore] load error:', err);
                patchState(store, {
                  loading: false,
                  error: (err as { message?: string }).message || 'Failed to load orders',
                });
              },
            })
          )
        )
      )
    ),

    updateOrder: rxMethod<{ id: string; dto: CustomerOrderUpdateRequest }>(
      pipe(
        tap(() => patchState(store, { loading: true })),
        switchMap(({ id, dto }) =>
          api.update(id, dto).pipe(
            tapResponse({
              next: () => {
                patchState(store, { loading: false });
                // Option: refresh the list or update the item in the array
              },
              error: (err: unknown) =>
                patchState(store, {
                  loading: false,
                  error: (err as { message?: string }).message || 'Update failed',
                }),
            })
          )
        )
      )
    ),
  }))
);
