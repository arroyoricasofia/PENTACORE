import { Routes } from '@angular/router';
import { PortalLayout } from './layouts/portal-layout/portal-layout';
import { NotFound, ServerError, Unauthorized } from '@pentacore/ui';
import { SalesPage } from './features/sales/components/sales-page/sales-page';
import { ContentManagePage } from './features/content-management/components/content-manage-page/content-manage-page';
import { TestPage } from './shared/components/test-page/test-page';

export const routes: Routes = [
  {
    path: 'auth',
    loadChildren: () => import('./features/auth/auth.routes').then((m) => m.AUTH_ROUTES),
  },
  {
    path: '',
    component: PortalLayout,
    children: [
      {
        path: 'dashboard',
        component: TestPage,
      },
      {
        path: 'inventory',
        //canActivate:
        loadChildren: () =>
          import('./features/inventory/inventory.routes').then((m) => m.INVENTORY_ROUTES),
      },
      {
        path: 'product',
        loadChildren: () =>
          import('./features/products/products.routes').then((m) => m.PRODUCTS_ROUTES),
      },
      {
        path: 'physical-counts',
        loadChildren: () =>
          import('./features/physical-count-report/physical-count-report.routes').then((m) => m.PHYSICAL_COUNT_REPORT_ROUTES),
      },
      {
        path: 'category',
        loadChildren: () =>
          import('./features/categories/category.routes').then((m) => m.CATEGORY_ROUTES),
      },
      {
        path: 'receiving',
        loadChildren: () =>
          import('./features/receiving/receiving.routes').then((m) => m.RECEIVING_ROUTES),

        children: [
          {
            path: 'suppliers',
            loadChildren: () => import('./features/suppliers/suppliers.routes').then((m) => m.SUPPLIERS_ROUTES),
          }
        ]
      },
      {
        path: 'releasing',
        loadChildren: () =>
          import('./features/releasing/releasing.routes').then((m) => m.RELEASING_ROUTES),
      },
      {
        path: 'warehouses',
        loadChildren: () =>
          import('./features/warehouses/warehouses.routes').then((m) => m.WAREHOUSES_ROUTES),
      },
      {
        path: 'adjustments',
        loadChildren: () =>
          import('./features/adjustments/adjustments.routes').then((m) => m.ADJUSTMENT_ROUTES),
      },
      {
        path: 'sales',
        component: SalesPage,
      },
      {
        path: 'accounts',
        loadChildren: () =>
          import('./features/accounts/accounts.routes').then((m) => m.ACCOUNTS_ROUTES),
      },
      {
        path: 'budgeting',
        loadChildren: () =>
          import('./features/budgeting/budgeting.routes').then((m) => m.BUDGETING_ROUTES),
      },
      {
        path: 'content-management',
        component: ContentManagePage,
      },
      {
        path: 'promotions',
        loadChildren: () =>
          import('./features/promotions/promotions.routes').then((m) => m.PROMOTIONS_ROUTES),
      },
      {
        path: 'requests',
        loadChildren: () =>
          import('./features/requests/requests.routes').then((m) => m.REQUESTS_ROUTES),
      },
      {
        path: 'customers',
        loadChildren: () =>
          import('./features/customers/customers.routes').then((m) => m.CUSTOMERS_ROUTES),
      },
      {
        path: 'orders',
        loadChildren: () => import('./features/orders/orders.routes').then((m) => m.ORDERS_ROUTES),
      },
      {
        path: 'chat',
        loadChildren: () => import('./features/chat/chat.routes').then((m) => m.CHAT_ROUTES),
      },
      {
        path: 'calls',
        loadChildren: () => import('./features/calls/calls.routes').then((m) => m.CALLS_ROUTES),
      },
      {
        path: 'settings',
        loadChildren: () =>
          import('./features/settings/settings.routes').then((m) => m.SETTINGS_ROUTES),
      },
      {
        path: 'error',
        children: [
          {
            path: '404',
            component: NotFound,
          },
          {
            path: '500',
            component: ServerError,
          },
          {
            path: 'unauthorized',
            component: Unauthorized,
          },
        ],
      },
      {
        path: '**',
        redirectTo: '/error/404',
      },
    ],
  },
];
