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
  pipe,
  switchMap,
  tap,
} from 'rxjs';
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
}

const initialState: CustomersState = {
  customers: [],
  meta: null,
  loading: false,
  error: null,
  query: '',
  typeFilter: [],
  page: 1,
};

export const CustomersStore = signalStore(
  { providedIn: 'root' },
  withState<CustomersState>(initialState),

  withComputed((store) => ({
    apiParams: computed(() => ({
      page: store.page(),
      query: store.query() || undefined,
      type: store.typeFilter().length > 0 ? store.typeFilter() : undefined,
    })),

    totalRecords: computed(() => store.meta()?.total ?? 0),
  })),

  withMethods((store, api = inject(CustomersApiService)) => ({
    setQuery: (query: string) => patchState(store, { query, page: 1 }),
    setTypeFilter: (typeFilter: UserType[]) => patchState(store, { typeFilter, page: 1 }),
    setPage: (page: number) => patchState(store, { page }),

    load: rxMethod<void>(
      pipe(
        debounceTime(300),
        tap(() => patchState(store, { loading: true, error: null })),
        switchMap(() =>
          api.getAll(store.apiParams()).pipe(
            tapResponse({
              next: (response) => {
                console.log('Customers loaded:', response);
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
