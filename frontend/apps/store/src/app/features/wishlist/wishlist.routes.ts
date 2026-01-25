import { Routes } from '@angular/router';
import { WishlistPage } from './components/wishlist-page/wishlist-page';

export const WISHLIST_ROUTES: Routes = [
  {
    path: '',
    component: WishlistPage,
    children: [
    ],
  },
];
