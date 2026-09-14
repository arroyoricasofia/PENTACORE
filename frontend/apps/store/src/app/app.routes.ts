import { Routes } from '@angular/router';
import { AuthLayout } from './layouts/main/auth-layout/auth-layout';
import { MainLayout } from './layouts/main/main-layout/main-layout';
import { NotFound, ServerError, Unauthorized } from '@pentacore/ui';
import { authGuard } from './core/guards/auth.guard';
import { customerOnlyGuard } from './core/guards/customer-only.guard';
import {brandSettingsResolver} from './core/resolvers/brand-settings-resolver';
export const routes: Routes = [
  {
    path: '',
    component: AuthLayout,
    resolve: { brandSettings: brandSettingsResolver },
    children: [
      { path: 'login', redirectTo: 'auth/login', pathMatch: 'full' },
      { path: 'signup', redirectTo: 'auth/register', pathMatch: 'full' },
      { path: 'register', redirectTo: 'auth/register', pathMatch: 'full' },
      {
        path: 'auth',
        loadChildren: () => import('./features/auth/auth.routes').then(m => m.AUTH_ROUTES),
      },
      {
        path: 'terms',
        loadChildren: () => import('./features/policies/terms.routes').then(m => m.TERMS_ROUTES),
      },
      {
        path: 'privacy',
        loadChildren: () =>
          import('./features/policies/privacy.routes').then(m => m.PRIVACY_ROUTES),
      },
      {
        path: 'about',
        loadChildren: () =>
          import('./features/about-us/about-us.routes').then(m => m.ABOUT_US_ROUTES),
      },
      {
        path: '',
        component: MainLayout,
        children: [
          {
            path: '',
            loadChildren: () => import('./features/shop/shop.routes').then(m => m.SHOP_ROUTES),
          },
          {
            path: 'notifications',
            loadChildren: () =>
              import('./features/notifications/notifications.routes').then(
                m => m.NOTIFICATIONS_ROUTES
              ),
          },
          {
            path: 'product/:slug-and-id',
            loadChildren: () =>
              import('./features/product/product.routes').then(m => m.PRODUCT_ROUTES),
          },
          {
            path: 'account',
            canActivate: [authGuard, customerOnlyGuard],
            loadChildren: () =>
              import('./layouts/account/account.routes').then(m => m.ACCOUNT_ROUTES),
          },
          {
            path: 'about-us',
            loadComponent: () =>
              import('./shared/components/test-page/test-page').then(m => m.TestPage),
          },
          {
            path: 'contact-us',
            loadComponent: () =>
              import('./shared/components/test-page/test-page').then(m => m.TestPage),
          },
          {
            path: 'cart',
            canActivate: [customerOnlyGuard],
            loadChildren: () => import('./features/cart/cart.routes').then(m => m.CART_ROUTES),
          },
          {
            path: 'wishlist',
            loadChildren: () =>
              import('./features/wishlist/wishlist.routes').then(m => m.WISHLIST_ROUTES),
          },
          {
            path: 'checkout',
            canActivate: [customerOnlyGuard],
            loadChildren: () =>
              import('./features/checkout/checkout.routes').then(m => m.CHECKOUT_ROUTES),
          },
          {
            path: 'feedback',
            loadChildren: () =>
              import('./features/feedback/feedback.routes').then(m => m.FEEDBACK_ROUTES),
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
        ],
      },
    ],
  },
];
