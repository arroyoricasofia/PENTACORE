import { Routes } from '@angular/router';
import { ReceivingPage } from './components/receiving-page/receiving-page';
import { CreateReceivingPage } from './components/create-receiving-page/create-receiving-page';
import { ReceivingDetailsPage } from './components/receiving-details-page/receiving-details-page';

export const RECEIVING_ROUTES: Routes = [
  {
    path: '',
    component: ReceivingPage,
  },
  {
    path: 'suppliers',
    loadChildren: () =>
      import('../../features/suppliers/suppliers.routes').then(m => m.SUPPLIERS_ROUTES),
  },
  {
    path: 'details',
    component: ReceivingDetailsPage,
  },
  {
    path: 'create',
    component: CreateReceivingPage,
  },
];
