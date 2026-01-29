import { Routes } from '@angular/router';

export const PROMOTIONS_ROUTES: Routes = [
  {
    path: 'events',
    loadChildren: () => import('./components/events/events.routes').then((m) => m.EVENT_ROUTES),
  },
  {
    path: 'coupons',
    loadChildren: () => import('./components/coupons/coupons.routes').then((m) => m.COUPONS_ROUTES),
  },
  {
    path: 'points-settings',
    loadChildren: () =>
      import('./components/points-settings/points-settings.routes').then(
        (m) => m.POINTSETTINGS_ROUTES,
      ),
  },
];
