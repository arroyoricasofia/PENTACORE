import { Routes } from '@angular/router';
import { TestPage } from '../../shared/components/test-page/test-page';

export const routes: Routes = [
  {
    path: 'releasing',
    component: TestPage,
    children: [
      {
        path: '',
      },
      {
        path: ':orderId',
      },
    ],
  },
  {
    path: 'release-queue',
  },
];
