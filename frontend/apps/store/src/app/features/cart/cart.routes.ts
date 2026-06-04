import { Routes } from '@angular/router';
import { CartPage } from './components/cart-page/cart-page';
import { authGuard } from '../../core/guards/auth.guard';

export const CART_ROUTES: Routes = [
  {
    path: '',
    component: CartPage,
    canActivate: [authGuard],
  },
];
