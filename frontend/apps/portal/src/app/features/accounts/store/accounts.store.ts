import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { tapResponse } from '@ngrx/operators';
import { debounceTime, distinctUntilChanged, pipe, switchMap, tap } from 'rxjs';
import { AccountsApiService, GetAccountsRequest } from '../services/accounts-api';
import { User, Meta, WarehouseScope } from '@pentacore/models';

export type SortByOption = 'name_asc' | 'name_desc' | 'date_asc' | 'date_desc' | 'login_desc';

interface AccountsState {
  accounts: User[];
  meta: Meta | null;
  loading: boolean;
  error: string | null;
  search: string;
  status: string | null;
  role: string[];
  scope: WarehouseScope | null;
  warehouses: string[];
  sortBy: SortByOption | null;
  page: number;
  pageSize: number;
}

const initialState: AccountsState = {
  accounts: [],
  meta: null,
  loading: false,
  error: null,
  search: '',
  status: null,
  role: [],
  scope: null,
  warehouses: [],
  sortBy: null,
  page: 1,
  pageSize: 20,
};

export const AccountsStore = signalStore(
  { providedIn: 'root' },
  withState<AccountsState>(initialState),

  withComputed(store => ({
    apiParams: computed((): GetAccountsRequest => {
      const page = store.page();
      const pageSize = store.pageSize();
      const search = store.search() || undefined;
      const status = store.status() || undefined;
      const role = store.role() && store.role().length ? store.role() : undefined;
      const scope = store.scope() || undefined;
      const warehouses = store.warehouses() && store.warehouses().length ? store.warehouses() : undefined;
      const sortBy = store.sortBy() || undefined;

      return {
        page,
        pageSize,
        limit: pageSize,
        search,
        status,
        role,
        scope,
        warehouses,
        sortBy,
        specificWarehouseOnly: false,
      };
    }),

    hasAccounts: computed(() => store.accounts().length > 0),
    totalRecords: computed(() => store.meta()?.total ?? 0),
    currentPage: computed(() => store.meta()?.currentPage ?? 1),
    lastPage: computed(() => store.meta()?.lastPage ?? 1),
  })),

  withMethods((store, api = inject(AccountsApiService)) => ({
    setSearch: (search: string) => patchState(store, { search, page: 1 }),
    setStatus: (status: string | null) => patchState(store, { status, page: 1 }),
    setRole: (role: string[] | null | undefined) =>
      patchState(store, { role: Array.isArray(role) ? role : [], page: 1 }),
    setScope: (scope: WarehouseScope | null) => patchState(store, { scope, page: 1 }),
    setWarehouses: (warehouses: string[] | null | undefined) =>
      patchState(store, { warehouses: Array.isArray(warehouses) ? warehouses : [], page: 1 }),
    setPage: (page: number) => patchState(store, { page }),
    setPageSize: (pageSize: number) => patchState(store, { pageSize, page: 1 }),
    setSortBy: (sortBy: SortByOption | null) => patchState(store, { sortBy, page: 1 }),
    resetFilters: () => patchState(store, { ...initialState }),

    reload: () => {
      patchState(store, { loading: true, error: null });
      api.getAccounts(store.apiParams()).subscribe({
        next: response => {
          patchState(store, {
            accounts: response.data,
            meta: response.meta,
            loading: false,
          });
        },
        error: (err: unknown) => {
          console.error('[AccountsStore] reload error:', err);
          patchState(store, {
            loading: false,
            error: (err as { message?: string }).message || 'Failed to load accounts',
          });
        },
      });
    },

    load: rxMethod<GetAccountsRequest>(
      pipe(
        debounceTime(250),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
        tap(() => patchState(store, { loading: true, error: null })),
        switchMap(params =>
          api.getAccounts(params).pipe(
            tapResponse({
              next: response => {
                patchState(store, {
                  accounts: response.data,
                  meta: response.meta,
                  loading: false,
                });
              },
              error: (err: unknown) => {
                console.error('[AccountsStore] load error:', err);
                patchState(store, {
                  loading: false,
                  error: (err as { message?: string }).message || 'Failed to load accounts',
                });
              },
            })
          )
        )
      )
    ),

    activate: rxMethod<string>(
      pipe(
        tap(() => patchState(store, { loading: true })),
        switchMap(id =>
          api.setActive(id).pipe(
            tapResponse({
              next: () => { 
                patchState(store, { loading: false });
                api.getAccounts(store.apiParams()).subscribe({
                  next: res => patchState(store, { accounts: res.data, meta: res.meta }),
                });
              },
              error: (err: unknown) =>
                patchState(store, { loading: false, error: (err as { message?: string }).message }),
            })
          )
        )
      )
    ),

    deactivate: rxMethod<string>(
      pipe(
        tap(() => patchState(store, { loading: true })),
        switchMap(id =>
          api.setInactive(id).pipe(
            tapResponse({
              next: () => {
                patchState(store, { loading: false });
                api.getAccounts(store.apiParams()).subscribe({
                  next: res => patchState(store, { accounts: res.data, meta: res.meta }),
                });
              },
              error: (err: unknown) =>
                patchState(store, { loading: false, error: (err as { message?: string }).message }),
            })
          )
        )
      )
    ),
  }))
);