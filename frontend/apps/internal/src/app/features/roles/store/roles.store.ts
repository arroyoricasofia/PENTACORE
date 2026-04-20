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
import { pipe, switchMap, tap } from 'rxjs';
import { RolesApiService } from '../services/roles-api';
import { Permission, Role, PermissionAction } from '@pentacore/models';

export interface PermissionGroup {
  name: string;
  displayName: string;
  expanded: boolean;
  permissions: Permission[];
}

export interface ModuleAccessEntry {
  label: string;
  icon: string;
  permissionKey: PermissionAction;
  permission?: Permission;
}

const MODULE_ACCESS_KEYS: Record<string, { label: string; icon: string; key: PermissionAction }> = {
  dashboard: { label: 'Dashboard', icon: 'pi pi-home', key: PermissionAction.DASHBOARD_MANAGE },
  inventory: { label: 'Inventory', icon: 'pi pi-warehouse', key: PermissionAction.INVENTORY_READ },
  receiving: { label: 'Receiving', icon: 'pi pi-truck', key: PermissionAction.RECEIVING_MANAGE },
  products: { label: 'Products', icon: 'pi pi-box', key: PermissionAction.PRODUCT_READ },
  categories: { label: 'Categories', icon: 'pi pi-tag', key: PermissionAction.CATEGORY_MANAGE },
  procurement: { label: 'Procurement', icon: 'pi pi-shopping-cart', key: PermissionAction.PROCUREMENT_MANAGE },
  payment: { label: 'Payment Approvals', icon: 'pi pi-verified', key: PermissionAction.PAYMENT_APPROVAL_MANAGE },
  customers: { label: 'Customers', icon: 'pi pi-users', key: PermissionAction.CUSTOMER_READ },
  sales: { label: 'Sales & Orders', icon: 'pi pi-chart-line', key: PermissionAction.ORDER_READ },
};

interface RolesState {
  roles: Role[];
  permissions: Permission[];
  selectedRole: Role | null;
  loading: boolean;
  detailsLoading: boolean;
  error: string | null;
  detailsError: string | null;
  search: string;
  page: number;
  pageSize: number;
  totalRecords: number;
}

const initialState: RolesState = {
  roles: [],
  permissions: [],
  selectedRole: null,
  loading: false,
  detailsLoading: false,
  error: null,
  detailsError: null,
  search: '',
  page: 1,
  pageSize: 10,
  totalRecords: 0,
};

export const RolesStore = signalStore(
  { providedIn: 'root' },
  withState<RolesState>(initialState),

  withComputed((store) => ({
    filteredRoles: computed(() => {
      const allRoles = store.roles();
      const query = store.search().toLowerCase().trim();
      const page = store.page();
      const pageSize = store.pageSize();

      let filtered = allRoles;
      if (query) {
        filtered = allRoles.filter((r) =>
          r.roleName.toLowerCase().includes(query)
        );
      }

      const start = (page - 1) * pageSize;
      return filtered.slice(start, start + pageSize);
    }),

    filteredTotal: computed(() => {
      const allRoles = store.roles();
      const query = store.search().toLowerCase().trim();
      if (!query) return allRoles.length;
      return allRoles.filter((r) =>
        r.roleName.toLowerCase().includes(query)
      ).length;
    }),

    modulePermissions: computed((): ModuleAccessEntry[] => {
      const permissions = store.permissions();
      
      return Object.entries(MODULE_ACCESS_KEYS).map(([_, config]) => {
        const found = permissions.find(p => p.name === config.key);
        return {
          label: config.label,
          icon: config.icon,
          permissionKey: config.key,
          permission: found
        };
      });
    }),

    permissionGroups: computed((): PermissionGroup[] => {
      const permissions = store.permissions();
      const moduleKeys = Object.values(MODULE_ACCESS_KEYS).map(v => v.key as string);
      
      const filteredPermissions = permissions.filter(p => !moduleKeys.includes(p.name));
      const groupMap = new Map<string, Permission[]>();

      for (const perm of filteredPermissions) {
        const colonIndex = perm.name.indexOf(':');
        const groupKey = colonIndex !== -1 ? perm.name.substring(0, colonIndex) : perm.name;

        if (!groupMap.has(groupKey)) {
          groupMap.set(groupKey, []);
        }
        groupMap.get(groupKey)!.push(perm);
      }

      return Array.from(groupMap.entries()).map(([key, perms]) => ({
        name: key,
        displayName: key
          .replace(/_/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase()),
        expanded: false,
        permissions: perms,
      }));
    }),
  })),

  withMethods((store, api = inject(RolesApiService)) => ({
    setSearch: (search: string) => patchState(store, { search, page: 1 }),
    setPage: (page: number) => patchState(store, { page }),
    setPageSize: (pageSize: number) => patchState(store, { pageSize, page: 1 }),

    loadRoles: rxMethod<void>(
      pipe(
        tap(() => patchState(store, { loading: true, error: null })),
        switchMap(() =>
          api.getAll().pipe(
            tapResponse({
              next: (roles) => {
                patchState(store, {
                  roles,
                  totalRecords: roles.length,
                  loading: false,
                });
              },
              error: (err: unknown) => {
                patchState(store, {
                  loading: false,
                  error: (err as { message?: string }).message || 'Failed to load roles',
                });
              },
            })
          )
        )
      )
    ),

    loadPermissions: rxMethod<void>(
      pipe(
        switchMap(() =>
          api.getPermissions().pipe(
            tapResponse({
              next: (permissions) => patchState(store, { permissions }),
              error: (err: unknown) => console.error('Failed to load permissions', err),
            })
          )
        )
      )
    ),

    selectRole: rxMethod<number>(
      pipe(
        tap(() => patchState(store, { detailsLoading: true, detailsError: null })),
        switchMap((id) =>
          api.get(id).pipe(
            tapResponse({
              next: (role) => {
                patchState(store, {
                  selectedRole: role,
                  detailsLoading: false,
                });
              },
              error: (err: unknown) => {
                patchState(store, {
                  detailsLoading: false,
                  detailsError: (err as { message?: string }).message || 'Failed to load role details'
                });
                console.error('Failed to load role details', err);
              },
            })
          )
        )
      )
    ),

    clearSelectedRole: () => patchState(store, { selectedRole: null }),

    updateRoleLocally: (updatedRole: Role) => {
      const roles = store.roles().map((r) => (r.id === updatedRole.id ? updatedRole : r));
      patchState(store, { roles, selectedRole: updatedRole });
    },
    
    removeRoleLocally: (id: number) => {
      const roles = store.roles().filter((r) => r.id !== id);
      patchState(store, { roles, selectedRole: null, totalRecords: roles.length });
    }
  }))
);
