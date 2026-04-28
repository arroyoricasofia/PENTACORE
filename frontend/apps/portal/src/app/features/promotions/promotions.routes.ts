import { Routes } from '@angular/router';
import { PromotionsLayout } from './components/promotions-layout/promotions-layout';

export const PROMOTIONS_ROUTES: Routes = [
  {
    path: '',
    component: PromotionsLayout,
    children: [
      {
        path: 'events',
        loadChildren: () => import('./components/events/events.routes').then(m => m.EVENT_ROUTES),
      },
      {
        path: 'coupons',
        loadChildren: () =>
          import('./components/coupons/coupons.routes').then(m => m.COUPONS_ROUTES),
      },
      {
        path: 'points-settings',
        loadChildren: () =>
          import('./components/points-settings/points-settings.routes').then(
            m => m.POINTSETTINGS_ROUTES
          ),
      },
      {
        path: '',
        redirectTo: 'coupons',
        pathMatch: 'full',
      },
    ],
  },
  {
    path: 'events/create',
    loadComponent: () =>
      import('./components/events/create-event-page/create-event-page').then(
        m => m.CreateEventPage
      ),
  },
  {
    path: 'events/:events_id',
    loadComponent: () =>
      import('./components/events/event-details-page/event-details-page').then(
        m => m.EventDetailsPage
      ),
  },
  {
    path: 'coupons/create',
    loadComponent: () =>
      import('./components/coupons/create-coupons-page/create-coupons-page').then(
        m => m.CreateCouponsPage
      ),
  },
  {
    path: 'coupons/:coupon-id/edit',
    loadComponent: () =>
      import('./components/coupons/create-coupons-page/create-coupons-page').then(
        m => m.CreateCouponsPage
      ),
  },
  {
    path: 'coupons/:coupon-id',
    loadComponent: () =>
      import('./components/coupons/coupons-details-page/coupons-details-page').then(
        m => m.CouponsDetailsPage
      ),
  },
  {
    path: 'points-settings/settings',
    loadComponent: () =>
      import('./components/points-settings/point-earnings-config-page/point-earnings-config-page').then(
        m => m.PointEarningsConfigPage
      ),
  },
];
