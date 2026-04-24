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
import { AuditLogsApiService } from '../services/audit-logs-api';
import { AuditLog, Meta } from '@pentacore/models';

interface AuditLogsState {
  logs: AuditLog[];
  meta: Meta | null;
  loading: boolean;
  error: string | null;
  page: number;
  pageSize: number;
  refreshTrigger: number;
  selectedLog: AuditLog | null;
  detailsVisible: boolean;
}

const initialState: AuditLogsState = {
  logs: [],
  meta: null,
  loading: false,
  error: null,
  page: 1,
  pageSize: 20,
  refreshTrigger: 0,
  selectedLog: null,
  detailsVisible: false,
};

export const AuditLogsStore = signalStore(
  { providedIn: 'root' },
  withState<AuditLogsState>(initialState),

  withComputed((store) => ({
    totalRecords: computed(() => store.meta()?.total ?? 0),
    apiParams: computed(() => ({
      page: store.page(),
      pageSize: store.pageSize(),
      _t: store.refreshTrigger(),
    })),
  })),

  withMethods((store, api = inject(AuditLogsApiService)) => {
    const reload = () =>
      patchState(store, (state) => ({ refreshTrigger: state.refreshTrigger + 1 }));

    return {
      setPage: (page: number) => patchState(store, { page }),
      setPageSize: (pageSize: number) => patchState(store, { pageSize, page: 1 }),
      closeDetails: () => patchState(store, { detailsVisible: false, selectedLog: null }),
      reload,

      openDetails: rxMethod<number>(
        pipe(
          tap(() => patchState(store, { loading: true, detailsVisible: true })),
          switchMap((id) =>
            api.get(id).pipe(
              tapResponse({
                next: (log) => patchState(store, { selectedLog: log, loading: false }),
                error: (err: unknown) => {
                  console.error('[AuditLogsStore] openDetails error:', err);
                  patchState(store, {
                    loading: false,
                    detailsVisible: false,
                    error: (err as { message?: string }).message ?? 'Failed to load details',
                  });
                },
              })
            )
          )
        )
      ),

      load: rxMethod<{ page: number; pageSize: number; _t: number }>(
        pipe(
          debounceTime(100),
          distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
          tap(() => patchState(store, { loading: true, error: null })),
          switchMap((params) =>
            api.getAll({ page: params.page, pageSize: params.pageSize }).pipe(
              tapResponse({
                next: (response) => {
                  patchState(store, {
                    logs: response.data,
                    meta: response.meta,
                    loading: false,
                  });
                },
                error: (err: unknown) => {
                  console.error('[AuditLogsStore] load error:', err);
                  patchState(store, {
                    loading: false,
                    error: (err as { message?: string }).message ?? 'Failed to load audit logs',
                  });
                },
              })
            )
          )
        )
      ),

      delete: rxMethod<number>(
        pipe(
          tap(() => patchState(store, { loading: true })),
          switchMap((id) =>
            api.delete(id).pipe(
              tapResponse({
                next: () => {
                  patchState(store, { loading: false, detailsVisible: false, selectedLog: null });
                  reload();
                },
                error: (err: unknown) =>
                  patchState(store, {
                    loading: false,
                    error: (err as { message?: string }).message ?? 'Failed to delete audit log',
                  }),
              })
            )
          )
        )
      ),
    };
  })
);
