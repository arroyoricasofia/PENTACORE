import { Routes } from '@angular/router';
import { AdjustmentsPage } from './components/adjustments-page/adjustments-page';
import { AdjustmentDetails } from './components/adjustment-details/adjustment-details';
import { CreateAdjustments } from './components/create-adjustments/create-adjustments';

export const ADJUSTMENT_ROUTES: Routes = [
  {
    path: '',
    component: AdjustmentsPage,
  },
  {
    path: 'details',
    component: AdjustmentDetails,
  },
  {
    path: 'create',
    component: CreateAdjustments,
  },
];
