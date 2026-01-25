import { Routes } from '@angular/router';
import { TestPage } from '../../shared/components/test-page/test-page';

export const routes: Routes = [
  {
    path: 'budgeting',
    component: TestPage,
    children: [
      {
        path: 'expenses',
        //loadChildren
      },
      {
        path: 'income',
        //loadChildren
      },
    ],
  },
];
