import { Routes } from '@angular/router';
import { PointSettingsPage } from './point-settings-page/point-settings-page';
import { PointEarningsConfigPage } from './point-earnings-config-page/point-earnings-config-page';

export const POINTSETTINGS_ROUTES: Routes = [
  {
    path: '',
    component: PointSettingsPage,
  },
  {
    path: 'settings',
    component: PointEarningsConfigPage,
  },
];
