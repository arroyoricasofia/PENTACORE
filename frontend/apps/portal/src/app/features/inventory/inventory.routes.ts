import { Routes } from '@angular/router';
import { TestPage } from '../../shared/components/test-page/test-page';

export const routes: Routes = [
  {
    path: '',
    component: TestPage,
  },
  {
    path: 'create',
    //loadChildren
    children: [
      {
        path: 'product',
        //loadChildren
      },
      {
        path: 'category',
        //loadChildren
      },
    ],
  },
];
