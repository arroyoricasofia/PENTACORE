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
import { AccountsApiService } from '../services/accounts-api';
import { EmployeeIndexRequest } from '@pentacore/validators';
import { User, Meta } from '@pentacore/models';
import { WarehouseScope } from '@pentacore/models';

export type InternalGetAccountsRequest = EmployeeIndexRequest & {
  search?: string;
  status?: string;
  limit?: number;
};

interface AccountsState {
  accounts: User[];
  meta: Meta | null;
  loading: boolean;
  error: string | null;
  // filter params
  search: string;
  status: string | null;
  role: number[];
  scope: WarehouseScope | null;
  warehouses: string[];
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
  page: 1,
  pageSize: 20,
};

export const AccountsStore = signalStore(
  { providedIn: 'root' },
  withState<AccountsState>(initialState),

  withComputed((store) => ({
    apiParams: computed((): InternalGetAccountsRequest => {
      const page = store.page();
      const limit = store.pageSize();
      const search = store.search() || undefined;
      const status = store.status() || undefined;
      const role = store.role().length ? store.role() : undefined;
      const scope = store.scope();

      if (scope === WarehouseScope.ALL) {
        return {
          page,
          limit,
          search,
          status,
          role,
          scope: WarehouseScope.ALL,
        };
      }

      if (scope === WarehouseScope.SPECIFIC) {
        return {
          page,
          limit,
          search,
          status,
          role,
          scope: WarehouseScope.SPECIFIC,
          warehouses: store.warehouses(),
        };
      }

      return {
        page,
        limit,
        search,
        status,
        role,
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
    setRole: (role: number[]) => patchState(store, { role, page: 1 }),
    setScope: (scope: WarehouseScope | null) => patchState(store, { scope, page: 1 }),
    setWarehouses: (warehouses: string[]) => patchState(store, { warehouses, page: 1 }),
    setPage: (page: number) => patchState(store, { page }),
    setPageSize: (pageSize: number) => patchState(store, { pageSize, page: 1 }),
    resetFilters: () => patchState(store, { ...initialState }),

    /** Force re-fetch the current page, bypassing distinctUntilChanged. */
    reload: () => {
      patchState(store, { loading: true, error: null });
      api.getAccounts(store.apiParams()).subscribe({
        next: (response) => {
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

    load: rxMethod<InternalGetAccountsRequest>(
      pipe(
        debounceTime(250),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
        tap(() => patchState(store, { loading: true, error: null })),
        switchMap((params) =>
          api.getAccounts(params).pipe(
            tapResponse({
              next: (response) => {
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
        switchMap((id) =>
          api.setActive(id).pipe(
            tapResponse({
              next: () => {
                patchState(store, { loading: false });
                api.getAccounts(store.apiParams()).subscribe({
                  next: (res) => patchState(store, { accounts: res.data, meta: res.meta }),
                });
              },
              error: (err: unknown) => patchState(store, { loading: false, error: (err as { message?: string }).message }),
            })
          )
        )
      )
    ),

    deactivate: rxMethod<string>(
      pipe(
        tap(() => patchState(store, { loading: true })),
        switchMap((id) =>
          api.setInactive(id).pipe(
            tapResponse({
              next: () => {
                patchState(store, { loading: false });
                api.getAccounts(store.apiParams()).subscribe({
                  next: (res) => patchState(store, { accounts: res.data, meta: res.meta }),
                });
              },
              error: (err: unknown) => patchState(store, { loading: false, error: (err as { message?: string }).message }),
            })
          )
        )
      )
    ),

    resetPassword: (id: string) => {
      patchState(store, { loading: true });
      return api.resetPassword(id).pipe(
        tap({
          next: () => patchState(store, { loading: false }),
          error: (err: unknown) => patchState(store, { loading: false, error: (err as { message?: string }).message })
        })
      );
    }
  }))
);
