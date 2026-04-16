import { Routes } from '@angular/router';
import { PortalLayout } from './layouts/portal-layout/portal-layout';
import { NotFound, ServerError, Unauthorized } from '@pentacore/ui';
import {authGuard} from './core/guards/auth-guard';
import {inject} from '@angular/core';
import {AuthService} from './core/services/auth-service';
import {authPagesGuard} from './core/guards/auth-pages-guard';
import { PublicQueuePage } from './features/releasing/components/public-queue-page/public-queue-page';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: () => {
      const auth = inject(AuthService)
      const user = auth.currentUser()

      if (!auth.isLoggedIn()) return '/auth/login'

      if (user?.roles?.some(r => r.roleName === 'admin')) return '/dashboard'
      if (user?.roles?.some(r => r.roleName === 'staff')) return '/orders'

      return '/dashboard'
    },
  },
  {
    path: 'auth',
    loadChildren: () => import('./features/auth/auth.routes').then(m => m.AUTH_ROUTES),
    canActivate: [authPagesGuard]
  },
  {
    path: 'releasing/public/:id',
    component: PublicQueuePage,
  },
  {
    path: '',
    component: PortalLayout,
    canActivate: [authGuard],
    children: [
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/orders/components/orders-dashboard-page/orders-dashboard-page').then(
            c => c.OrdersDashboardPage
          ),
      },
      {
        path: 'inventory',
        //canActivate:
        loadChildren: () =>
          import('./features/inventory/inventory.routes').then(m => m.INVENTORY_ROUTES),
      },
      {
        path: 'product',
        loadChildren: () =>
          import('./features/products/products.routes').then(m => m.PRODUCTS_ROUTES),
      },
      {
        path: 'category',
        loadChildren: () =>
          import('./features/categories/category.routes').then(m => m.CATEGORY_ROUTES),
      },
      {
        path: 'purchase-orders',
        loadChildren: () =>
          import('./features/purchase-orders/purchase-orders.routes').then(m => m.PURCHASE_ORDERS_ROUTES),
      },
      {
        path: 'receiving',
        loadChildren: () =>
          import('./features/receiving/receiving.routes').then(m => m.RECEIVING_ROUTES),
      },
      /*
      {
        path: 'suppliers',
        loadChildren: () =>
          import('./features/suppliers/suppliers.routes').then(m => m.SUPPLIERS_ROUTES),
      },
      {
        path: 'suppliers',
        loadChildren: () => import('./features/suppliers/suppliers.routes').then((m) => m.SUPPLIERS_ROUTES),
      },
      */
      {
        path: 'releasing',
        loadChildren: () =>
          import('./features/releasing/releasing.routes').then(m => m.RELEASING_ROUTES),
      },
      {
        path: 'warehouses',
        loadChildren: () =>
          import('./features/warehouses/warehouses.routes').then(m => m.WAREHOUSES_ROUTES),
      },
      {
        path: 'adjustments',
        loadChildren: () =>
          import('./features/adjustments/adjustments.routes').then(m => m.ADJUSTMENT_ROUTES),
      },
      {
        path: 'sales',
        loadComponent: () =>
          import('./features/sales/components/sales-page/sales-page').then(c => c.SalesPage),
      },
      {
        path: 'accounts',
        loadChildren: () =>
          import('./features/accounts/accounts.routes').then(m => m.ACCOUNTS_ROUTES),
      },
      // {
      //   path: 'budgeting',
      //   loadChildren: () =>
      //     import('./features/budgeting/budgeting.routes').then(m => m.BUDGETING_ROUTES),
      // },
      /* {
        path: 'content-management',
        loadComponent: () =>
          import(
            './features/content-management/components/content-manage-page/content-manage-page'
          ).then(c => c.ContentManagePage),
      }, */
      {
        path: 'promotions',
        loadChildren: () =>
          import('./features/promotions/promotions.routes').then(m => m.PROMOTIONS_ROUTES),
      },
      {
        path: 'requests',
        loadChildren: () =>
          import('./features/requests/requests.routes').then(m => m.REQUESTS_ROUTES),
      },
      {
        path: 'customers',
        loadChildren: () =>
          import('./features/customers/customers.routes').then(m => m.CUSTOMERS_ROUTES),
      },
      {
        path: 'payment-approvals',
        loadChildren: () =>
          import('./features/payment-approvals/payment-approval.routes').then(m => m.PAYMENT_APPROVAL_ROUTES),
      },
      {
        path: 'orders/payment-approvals',
        redirectTo: 'payment-approvals',
        pathMatch: 'full',
      },
      {
        path: 'orders',
        loadChildren: () => import('./features/orders/orders.routes').then(m => m.ORDERS_ROUTES),
      },
      {
        path: 'chat',
        loadChildren: () => import('./features/chat/chat.routes').then(m => m.CHAT_ROUTES),
      },
      // {
      //   path: 'calls',
      //   loadChildren: () => import('./features/calls/calls.routes').then(m => m.CALLS_ROUTES),
      // },
      {
        path: 'settings',
        loadChildren: () =>
          import('./features/settings/settings.routes').then(m => m.SETTINGS_ROUTES),
      },
    ],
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
];
