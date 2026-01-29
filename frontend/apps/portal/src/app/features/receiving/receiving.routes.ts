import { Routes } from '@angular/router';
import { ReceivingPage } from './components/receiving-page/receiving-page';
import { CreateReceivingPage } from './components/create-receiving-page/create-receiving-page';

export const RECEIVING_ROUTES: Routes = [
  {
    path: '',
    component: ReceivingPage,
  },
  {
    path: 'create/:type',
    component: CreateReceivingPage,
  },
  {
    path: 'suppliers',
    loadChildren: () =>
      import('./components/suppliers/suppliers.routes').then((m) => m.SUPPLIERS_ROUTES),
  },
];
