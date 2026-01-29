import { Routes } from '@angular/router';
import { InventoryPage } from './components/inventory-page/inventory-page';

export const INVENTORY_ROUTES: Routes = [
  {
    path: '',
    component: InventoryPage,
  },
  {
    path: 'create',
    loadChildren: () => import('./components/create/create.routes').then((m) => m.CREATE_ROUTES),
  },
];
