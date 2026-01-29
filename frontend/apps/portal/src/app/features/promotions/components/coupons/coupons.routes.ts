import { Routes } from '@angular/router';
import { CouponsPage } from './coupons-page/coupons-page';
import { CouponsDetailsPage } from './coupons-details-page/coupons-details-page';
import { CreateCouponsPage } from './create-coupons-page/create-coupons-page';

export const COUPONS_ROUTES: Routes = [
  {
    path: '',
    component: CouponsPage,
  },
  {
    path: ':coupon-id',
    component: CouponsDetailsPage,
  },
  {
    path: 'create',
    component: CreateCouponsPage,
  },
];
