import { Routes } from '@angular/router';
import { ReceivingPage } from './components/receiving-page/receiving-page';
import { CreateReceivingPage } from './components/create-receiving-page/create-receiving-page';
import { ReceivingConfirmPage } from './components/receiving-confirm-page/receiving-confirm-page';
import { ReceivingDetailsPage } from './components/receiving-details-page/receiving-details-page';

export const RECEIVING_ROUTES: Routes = [
  {
    path: '',
    component: ReceivingPage,
  },
  {
    path: 'create',
    component: CreateReceivingPage,
  },
  {
    path: ':id/confirm',
    component: ReceivingConfirmPage,
  },
  // {
  //   path: 'suppliers',
  //   loadChildren: () =>
  //     import('../../features/suppliers/suppliers.routes').then(m => m.SUPPLIERS_ROUTES),
  // },
  {
    path: ':id/details',
    component: ReceivingDetailsPage,
  },
];
