import { Routes } from '@angular/router';
import { BudgetingPage } from './components/budgeting-page/budgeting-page';

export const BUDGETING_ROUTES: Routes = [
  {
    path: '',
    component: BudgetingPage,
  },
  {
    path: 'expenses',
    component: BudgetingPage,
    data: { type: 'expenses' },
  },
  {
    path: 'income',
    component: BudgetingPage,
    data: { type: 'income' },
  },
];
