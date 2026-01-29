import { Routes } from '@angular/router';
import { MainLayout } from './layouts/main/main-layout/main-layout';
import { NotFound, ServerError, Unauthorized } from '@pentacore/ui';
import { HomePage } from './features/shop/components/home-page/home-page';
import { ShopPage } from './features/shop/components/shop-page/shop-page';
import { ProductPage } from './features/product/components/product-page/product-page';
import { TestPage } from './shared/components/test-page/test-page';

export const routes: Routes = [
  {
    path: '',
    component: MainLayout,
    children: [
      {
        path: '',
        component: HomePage,
      },
      {
        path: 'shop',
        component: ShopPage,
      },
      {
        path: 'product/:slug-and-id',
        component: ProductPage,
      },
      {
        path: 'account',
        loadChildren: () =>
          import('./layouts/account/account.routes').then((m) => m.ACCOUNT_ROUTES),
      },
      {
        path: 'auth',
        loadChildren: () => import('./features/auth/auth.routes').then((m) => m.AUTH_ROUTES),
      },
      {
        path: 'terms',
        loadChildren: () => import('./features/policies/terms.routes').then((m) => m.TERMS_ROUTES),
      },
      {
        path: 'privacy',
        loadChildren: () =>
          import('./features/policies/privacy.routes').then((m) => m.PRIVACY_ROUTES),
      },
      {
        path: 'about-us',
        component: TestPage,
      },
      {
        path: 'contact-us',
        component: TestPage,
      },
      {
        path: 'my-orders',
        component: TestPage,
      },
      {
        path: 'rewards',
        component: TestPage,
      },
      {
        path: 'cart',
        loadChildren: () => import('./features/cart/cart.routes').then((m) => m.CART_ROUTES),
      },
      {
        path: 'wishlist',
        loadChildren: () =>
          import('./features/wishlist/wishlist.routes').then((m) => m.WISHLIST_ROUTES),
      },
      {
        path: 'feedback',
        component: TestPage,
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
