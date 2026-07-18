import { Routes } from '@angular/router';
import { FacebookPages } from './components/facebook-pages/facebook-pages';
import { CreateFacebookPage } from './components/create-facebook-page/create-facebook-page';
import { EditFacebookPage } from './components/edit-facebook-page/edit-facebook-page';
import {CreateDiscrepancyReportPage} from './components/create-discrepancy-report-page/create-discrepancy-report-page';

export const DISCREPANCY_REPORTS_ROUTES: Routes = [
  {
    path: '',
    component: FacebookPages,
  },
  {
    path: ':id',
    component: FacebookPages,
  },
  {
    path: 'create',
    component: CreateDiscrepancyReportPage,
  },
];
