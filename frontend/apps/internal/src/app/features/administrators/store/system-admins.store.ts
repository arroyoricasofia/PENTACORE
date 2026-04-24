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
import { User, Meta } from '@pentacore/models';
import { CreateSystemAdminRequest } from '@pentacore/validators';
import {
  SystemAdminsApiService,
  CreateSystemAdminResponse,
} from '../services/system-admin-api';

interface SystemAdminsState {
  admins: User[];
  selectedAdmin: User | null;
  meta: Meta | null;
  loading: boolean;
  detailsLoading: boolean;
  error: string | null;
  page: number;
  pageSize: number;
  refreshTrigger: number;
  generatedPassword: string | null;
}

const initialState: SystemAdminsState = {
  admins: [],
  selectedAdmin: null,
  meta: null,
  loading: false,
  detailsLoading: false,
  error: null,
  page: 1,
  pageSize: 20,
  refreshTrigger: 0,
  generatedPassword: null,
};

export const SystemAdminsStore = signalStore(
  { providedIn: 'root' },
  withState<SystemAdminsState>(initialState),

  withComputed((store) => ({
    totalRecords: computed(() => store.meta()?.total ?? 0),
    apiParams: computed(() => ({
      page: store.page(),
      pageSize: store.pageSize(),
      _t: store.refreshTrigger(),
    })),
  })),

  withMethods((store, api = inject(SystemAdminsApiService)) => {
    const reload = () =>
      patchState(store, (state) => ({ refreshTrigger: state.refreshTrigger + 1 }));

    return {
      setPage: (page: number) => patchState(store, { page }),
      setPageSize: (pageSize: number) => patchState(store, { pageSize, page: 1 }),
      clearGeneratedPassword: () => patchState(store, { generatedPassword: null }),
      clearSelectedAdmin: () => patchState(store, { selectedAdmin: null }),
      reload,

      load: rxMethod<{ page: number; pageSize: number; _t: number }>(
        pipe(
          debounceTime(150),
          distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
          tap(() => patchState(store, { loading: true, error: null })),
          switchMap((params) =>
            api.getAll({ page: params.page, pageSize: params.pageSize }).pipe(
              tapResponse({
                next: (response) =>
                  patchState(store, {
                    admins: response.data,
                    meta: response.meta,
                    loading: false,
                  }),
                error: (err: unknown) => {
                  console.error('[SystemAdminsStore] load error:', err);
                  patchState(store, {
                    loading: false,
                    error: (err as { message?: string }).message ?? 'Failed to load administrators',
                  });
                },
              })
            )
          )
        )
      ),

      loadOne: rxMethod<string>(
        pipe(
          tap(() => patchState(store, { detailsLoading: true, error: null })),
          switchMap((id) =>
            api.get(id).pipe(
              tapResponse({
                next: (admin) => patchState(store, { selectedAdmin: admin, detailsLoading: false }),
                error: (err: unknown) => {
                  console.error('[SystemAdminsStore] loadOne error:', err);
                  patchState(store, {
                    detailsLoading: false,
                    error: (err as { message?: string }).message ?? 'Failed to load administrator',
                  });
                },
              })
            )
          )
        )
      ),

      create: rxMethod<CreateSystemAdminRequest>(
        pipe(
          tap(() => patchState(store, { loading: true, error: null })),
          switchMap((dto) =>
            api.create(dto).pipe(
              tapResponse({
                next: (result: CreateSystemAdminResponse) => {
                  patchState(store, {
                    loading: false,
                    generatedPassword: result.password,
                  });
                  reload();
                },
                error: (err: unknown) => {
                  console.error('[SystemAdminsStore] create error:', err);
                  patchState(store, {
                    loading: false,
                    error: (err as { message?: string }).message ?? 'Failed to create administrator',
                  });
                },
              })
            )
          )
        )
      ),

      resetPassword: rxMethod<string>(
        pipe(
          tap(() => patchState(store, { detailsLoading: true, error: null })),
          switchMap((id) =>
            api.resetPassword(id).pipe(
              tapResponse({
                next: (result) =>
                  patchState(store, {
                    detailsLoading: false,
                    generatedPassword: result.password,
                  }),
                error: (err: unknown) => {
                  console.error('[SystemAdminsStore] resetPassword error:', err);
                  patchState(store, {
                    detailsLoading: false,
                    error: (err as { message?: string }).message ?? 'Failed to reset password',
                  });
                },
              })
            )
          )
        )
      ),

      delete: rxMethod<string>(
        pipe(
          tap(() => patchState(store, { loading: true, error: null })),
          switchMap((id) =>
            api.delete(id).pipe(
              tapResponse({
                next: () => {
                  patchState(store, { loading: false });
                  reload();
                },
                error: (err: unknown) => {
                  console.error('[SystemAdminsStore] delete error:', err);
                  patchState(store, {
                    loading: false,
                    error: (err as { message?: string }).message ?? 'Failed to delete administrator',
                  });
                },
              })
            )
          )
        )
      ),
    };
  })
);
