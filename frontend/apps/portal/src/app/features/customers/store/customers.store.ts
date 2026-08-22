import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { tapResponse } from '@ngrx/operators';
import { debounceTime, pipe, switchMap, tap } from 'rxjs';
import { CustomersApiService, CustomerListItem } from '../services/customers-api';
import { Meta, UserType } from '@pentacore/models';

interface CustomersState {
  customers: CustomerListItem[];
  meta: Meta | null;
  loading: boolean;
  error: string | null;
  query: string;
  typeFilter: UserType[];
  page: number;
  activityFilter: 'all' | 'active' | 'inactive' | 'never';
  pendingDiscountsFilter: boolean;
  orderStartDate: string | null;
  orderEndDate: string | null;
  sort: 'createdAt' | 'lastOrderAt' | 'ordersCount' | 'pendingDiscounts';
  direction: 'asc' | 'desc';
}

const initialState: CustomersState = {
  customers: [],
  meta: null,
  loading: false,
  error: null,
  query: '',
  typeFilter: [],
  page: 1,
  activityFilter: 'all',
  pendingDiscountsFilter: false,
  orderStartDate: null,
  orderEndDate: null,
  sort: 'createdAt',
  direction: 'desc',
};

export const CustomersStore = signalStore(
  { providedIn: 'root' },
  withState<CustomersState>(initialState),

  withComputed(store => ({
    apiParams: computed(() => ({
      page: store.page(),
      query: store.query() || undefined,
      type: store.typeFilter().length > 0 ? store.typeFilter() : undefined,
      inactivity:
        store.activityFilter() === 'active'
          ? ('active' as const)
          : store.activityFilter() === 'inactive' || store.activityFilter() === 'never'
            ? ('inactive' as const)
            : undefined,
      inactivityReason:
        store.activityFilter() === 'never' ? ('no_orders_ever' as const) : undefined,
      hasPendingDiscounts: store.pendingDiscountsFilter() || undefined,
      orderStartDate: store.orderStartDate() || undefined,
      orderEndDate: store.orderEndDate() || undefined,
      sort: store.sort(),
      direction: store.direction(),
    })),

    totalRecords: computed(() => store.meta()?.total ?? 0),
  })),

  withMethods((store, api = inject(CustomersApiService)) => ({
    setQuery: (query: string) => patchState(store, { query, page: 1 }),
    setTypeFilter: (typeFilter: UserType[]) => patchState(store, { typeFilter, page: 1 }),
    setPage: (page: number) => patchState(store, { page }),
    setActivityFilter: (activityFilter: CustomersState['activityFilter']) =>
      patchState(store, { activityFilter, page: 1 }),
    setPendingDiscountsFilter: (pendingDiscountsFilter: boolean) =>
      patchState(store, { pendingDiscountsFilter, page: 1 }),
    setOrderTimeline: (orderStartDate: string | null, orderEndDate: string | null) =>
      patchState(store, { orderStartDate, orderEndDate, page: 1 }),
    setSort: (sort: CustomersState['sort'], direction: CustomersState['direction']) =>
      patchState(store, { sort, direction, page: 1 }),

    load: rxMethod<void>(
      pipe(
        debounceTime(300),
        tap(() => patchState(store, { loading: true, error: null })),
        switchMap(() =>
          api.getAll(store.apiParams()).pipe(
            tapResponse({
              next: response => {
                patchState(store, {
                  customers: response.customers,
                  meta: response.meta,
                  loading: false,
                });
              },
              error: (err: { message?: string }) => {
                patchState(store, {
                  loading: false,
                  error: err.message || 'Failed to load customers',
                });
              },
            })
          )
        )
      )
    ),
  }))
);
