import { Routes } from '@angular/router';
import { TestPage } from '../../shared/components/test-page/test-page';

export const routes: Routes = [
  {
    path: 'receiving',
    component: TestPage,
    children: [
      {
        path: '',
        //loadChildren
      },
      {
        path: ':type/transfer-id/order-id',
      },
      {
        path: 'create/:type',
      },
      {
        path: 'suppliers',
        children: [
          {
            path: '',
          },
          {
            path: 'create',
          },
          {
            path: 'edit/:supplierId',
          },
        ],
      },
    ],
  },
];
