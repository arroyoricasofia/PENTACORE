import { Routes } from '@angular/router';
import { PortalLayout } from './layouts/portal-layout/portal-layout';
import { NotFound, ServerError, Unauthorized } from '@pentacore/ui';
import { authGuard } from './core/guards/auth-guard';
import { inject } from '@angular/core';
import { AuthService } from './core/services/auth-service';
import { authPagesGuard } from './core/guards/auth-pages-guard';
import { PublicQueuePage } from './features/releasing/components/public-queue-page/public-queue-page';
import { PermissionAction, UserType } from '@pentacore/models';
import { roleGuard } from './core/guards/role-guard';
import { permissionGuard } from './core/guards/permission-guard';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: () => {
      const auth = inject(AuthService);

      if (!auth.isLoggedIn()) return '/auth/login';

      // Ordered list of routes to try, with their required permissions
      const routePermissions: [string, PermissionAction][] = [
        ['/dashboard', PermissionAction.DASHBOARD_READ],
        ['/orders', PermissionAction.ORDER_READ],
        ['/inventory', PermissionAction.INVENTORY_READ],
        ['/product', PermissionAction.PRODUCT_READ],
        ['/category', PermissionAction.CATEGORY_MANAGE],
        ['/receiving', PermissionAction.RECEIVING_READ],
        ['/purchase-orders', PermissionAction.PROCUREMENT_MANAGE],
        ['/releasing', PermissionAction.RELEASING_READ],
        ['/warehouses', PermissionAction.WAREHOUSE_READ],
        ['/suppliers', PermissionAction.SUPPLIER_READ],
        ['/adjustments', PermissionAction.ADJUSTMENT_READ],
        ['/sales', PermissionAction.SALES_READ],
        ['/accounts', PermissionAction.EMPLOYEE_READ],
        ['/promotions', PermissionAction.COUPON_READ],
        ['/requests', PermissionAction.REFUND_READ],
        ['/customers', PermissionAction.CUSTOMER_READ],
        ['/payment-approvals', PermissionAction.PAYMENT_APPROVAL_MANAGE],
        ['/facebook-pages', PermissionAction.FACEBOOK_PAGES_MANAGE],
        ['/chat', PermissionAction.CHAT_READ],
        ['/discrepancies', PermissionAction.DISCREPANCIES_READ],
        ['/brand', PermissionAction.BRAND_READ],
        ['/budgeting', PermissionAction.BUDGET_READ],
      ];

      for (const [route, permission] of routePermissions) {
        if (auth.hasPermission(permission)) {
          return route;
        }
      }

      // Fallback to settings if no other module permissions match
      return '/settings';
    },
  },
  {
    path: 'auth',
    loadChildren: () => import('./features/auth/auth.routes').then(m => m.AUTH_ROUTES),
    canActivate: [authPagesGuard],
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
        canActivate: [permissionGuard],
        data: { permission: PermissionAction.DASHBOARD_READ },
        loadComponent: () =>
          import('./features/orders/components/orders-dashboard-page/orders-dashboard-page').then(
            c => c.OrdersDashboardPage
          ),
      },
      {
        path: 'inventory',
        canActivate: [permissionGuard],
        data: { permission: PermissionAction.INVENTORY_READ },
        loadChildren: () =>
          import('./features/inventory/inventory.routes').then(m => m.INVENTORY_ROUTES),
      },
      {
        path: 'product',
        canActivate: [permissionGuard],
        data: { permission: PermissionAction.PRODUCT_READ },
        loadChildren: () =>
          import('./features/products/products.routes').then(m => m.PRODUCTS_ROUTES),
      },
      {
        path: 'category',
        canActivate: [permissionGuard],
        data: { permission: PermissionAction.CATEGORY_MANAGE },
        loadChildren: () =>
          import('./features/categories/category.routes').then(m => m.CATEGORY_ROUTES),
      },
      {
        path: 'purchase-orders',
        canActivate: [permissionGuard],
        data: { permission: PermissionAction.PROCUREMENT_MANAGE },
        loadChildren: () =>
          import('./features/purchase-orders/purchase-orders.routes').then(
            m => m.PURCHASE_ORDERS_ROUTES
          ),
      },
      {
        path: 'receiving',
        canActivate: [permissionGuard],
        data: { permission: PermissionAction.RECEIVING_READ },
        loadChildren: () =>
          import('./features/receiving/receiving.routes').then(m => m.RECEIVING_ROUTES),
      },
      {
        path: 'discrepancies',
        canActivate: [permissionGuard],
        data: { permission: PermissionAction.DISCREPANCIES_READ },
        loadChildren: () =>
          import('./features/discrepancy-reports/discrepancy-reports.routes').then(m => m.DISCREPANCY_REPORTS_ROUTES),
      },
      {
        path: 'releasing',
        canActivate: [permissionGuard],
        data: { permission: PermissionAction.RELEASING_READ },
        loadChildren: () =>
          import('./features/releasing/releasing.routes').then(m => m.RELEASING_ROUTES),
      },
      {
        path: 'warehouses',
        canActivate: [permissionGuard],
        data: { permission: PermissionAction.WAREHOUSE_READ },
        loadChildren: () =>
          import('./features/warehouses/warehouses.routes').then(m => m.WAREHOUSES_ROUTES),
      },
      {
        path: 'suppliers',
        canActivate: [permissionGuard],
        data: { permission: PermissionAction.SUPPLIER_READ },
        loadChildren: () =>
          import('./features/suppliers/suppliers.routes').then(m => m.SUPPLIERS_ROUTES),
      },
      {
        path: 'adjustments',
        canActivate: [permissionGuard],
        data: { permission: PermissionAction.ADJUSTMENT_READ },
        loadChildren: () =>
          import('./features/adjustments/adjustments.routes').then(m => m.ADJUSTMENT_ROUTES),
      },
      {
        path: 'sales',
        canActivate: [permissionGuard],
        data: { permission: PermissionAction.SALES_READ },
        loadComponent: () =>
          import('./features/sales/components/sales-page/sales-page').then(c => c.SalesPage),
      },
      {
        path: 'forecast',
        redirectTo: 'sales',
        pathMatch: 'full',
      },
      {
        path: 'model',
        canActivate: [permissionGuard],
        data: { permission: PermissionAction.SALES_READ },
        loadComponent: () =>
          import('./features/sales/components/model-performance-page/model-performance-page').then(
            c => c.ModelPerformancePage
          ),
      },
      {
        path: 'accounts',
        canActivate: [permissionGuard],
        data: { permission: PermissionAction.EMPLOYEE_READ },
        loadChildren: () =>
          import('./features/accounts/accounts.routes').then(m => m.ACCOUNTS_ROUTES),
      },
      {
        path: 'promotions',
        canActivate: [permissionGuard],
        data: { permission: PermissionAction.COUPON_READ },
        loadChildren: () =>
          import('./features/promotions/promotions.routes').then(m => m.PROMOTIONS_ROUTES),
      },
      {
        path: 'requests',
        canActivate: [permissionGuard],
        data: { permission: PermissionAction.REFUND_READ },
        loadChildren: () =>
          import('./features/requests/requests.routes').then(m => m.REQUESTS_ROUTES),
      },
      {
        path: 'customers',
        canActivate: [permissionGuard],
        data: { permission: PermissionAction.CUSTOMER_READ },
        loadChildren: () =>
          import('./features/customers/customers.routes').then(m => m.CUSTOMERS_ROUTES),
      },
      {
        path: 'facebook-pages',
        loadChildren: () =>
          import('./features/facebook-pages/facebook-pages.routes').then(
            m => m.FACEBOOK_PAGES_ROUTES
          ),
      },
      {
        path: 'payment-approvals',
        canActivate: [permissionGuard],
        data: { permission: PermissionAction.PAYMENT_APPROVAL_MANAGE },
        loadChildren: () =>
          import('./features/payment-approvals/payment-approval.routes').then(
            m => m.PAYMENT_APPROVAL_ROUTES
          ),
      },
      {
        path: 'orders/payment-approvals',
        redirectTo: 'payment-approvals',
        pathMatch: 'full',
      },
      {
        path: 'orders',
        canActivate: [permissionGuard],
        data: { permission: PermissionAction.ORDER_READ },
        loadChildren: () => import('./features/orders/orders.routes').then(m => m.ORDERS_ROUTES),
      },
      {
        path: 'chat',
        canActivate: [permissionGuard],
        data: { permission: PermissionAction.CHAT_READ },
        loadChildren: () => import('./features/chat/chat.routes').then(m => m.CHAT_ROUTES),
      },
      {
        path: 'brand',
        canActivate: [permissionGuard],
        data: { permission: PermissionAction.BRAND_READ },
        loadChildren: () => import('./features/brand-settings/brand-settings.routes').then(m => m.BRAND_SETTINGS_ROUTES),
      },
      {
        path: 'audit-logs',
        canActivate: [roleGuard],
        data: { roles: [UserType.ROOT, UserType.SYSTEM_ADMIN] },
        loadChildren: () =>
          import('./features/audit-logs/audit-logs.routes').then(m => m.AUDIT_LOGS_ROUTES),
      },
      {
        path: 'budgeting',
        canActivate: [permissionGuard],
        data: { permission: PermissionAction.BUDGET_READ },
        loadChildren: () =>
          import('./features/budgeting/budgeting.routes').then(m => m.BUDGETING_ROUTES),
      },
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
    component: NotFound,
  },
];

