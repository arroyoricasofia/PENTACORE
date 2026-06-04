import { computed, inject } from '@angular/core';
import {
  patchState,
  signalStore,
  withComputed,
  withHooks,
  withMethods,
  withState,
} from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { pipe, switchMap, tap } from 'rxjs';
import { tapResponse } from '@ngrx/operators';
import { Category } from '@pentacore/models';
import { TreeNode } from 'primeng/api';
import { CategoriesApiService } from '../services/categories-api';

interface CategoriesState {
  categories: Category[];
  loading: boolean;
  error: string | null;
}

const initialState: CategoriesState = {
  categories: [],
  loading: false,
  error: null,
};

export const CategoriesStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withComputed(store => ({
    tree: computed<TreeNode[]>(() =>
      store.categories().map(category => ({
        key: 'cat_' + category.id,
        label: category.name,
        data: category,
        children: (category.subCategories ?? []).map(sub => ({
          key: 'sub_' + sub.id,
          label: sub.name,
          data: sub,
          leaf: true,
        })),
        leaf: !category.subCategories?.length,
      }))
    ),
  })),
  withMethods((store, categoriesApi = inject(CategoriesApiService)) => ({
    loadAll: rxMethod<void>(
      pipe(
        tap(() => patchState(store, { loading: true, error: null })),
        switchMap(() =>
          categoriesApi.getAll().pipe(
            tapResponse({
              next: categories => patchState(store, { categories, loading: false }),
              error: err => {
                console.error('Error loading categories:', err);
                patchState(store, { loading: false, error: 'Failed to load categories' });
              },
            })
          )
        )
      )
    ),

    refresh() {
      patchState(store, { loading: true, error: null });
      categoriesApi.getAll().subscribe({
        next: categories => patchState(store, { categories, loading: false }),
        error: err => {
          console.error('Error refreshing categories:', err);
          patchState(store, { loading: false, error: 'Failed to refresh categories' });
        },
      });
    },
  })),
  withHooks({
    onInit(store) {
      store.loadAll();
    },
  })
);
