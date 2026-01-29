import { Routes } from '@angular/router';
import { BudgetingPage } from './components/budgeting-page/budgeting-page';
import { BudgetingLayout } from './components/budgeting-layout/budgeting-layout';

export const BUDGETING_ROUTES: Routes = [
  {
    path: '',
    component: BudgetingLayout, //for tabs
    children: [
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
    ],
  },
];
