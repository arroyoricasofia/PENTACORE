import { Routes } from '@angular/router';
import { HomePage } from './components/home-page/home-page';
import { ShopPage } from './components/shop-page/shop-page';

export const SHOP_ROUTES: Routes = [
  {
    path: '',
    component: HomePage,
  },
  {
    path: 'shop',
    component: ShopPage,
  },
];
