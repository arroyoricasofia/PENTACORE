import { Routes } from '@angular/router';
import { DiscrepancyReportsPage } from './components/discrepancy-reports-page/discrepancy-reports-page';
import { CreateDiscrepancyReportPage } from './components/create-discrepancy-report-page/create-discrepancy-report-page';
import { DiscrepancyReportsDetailsPage } from './components/discrepancy-reports-details-page/discrepancy-reports-details-page';

export const DISCREPANCY_REPORTS_ROUTES: Routes = [
  {
    path: '',
    component: DiscrepancyReportsPage,
  },
  {
    path: 'create',
    component: CreateDiscrepancyReportPage,
  },
  {
    path: ':id',
    component: DiscrepancyReportsDetailsPage,
  },
];
