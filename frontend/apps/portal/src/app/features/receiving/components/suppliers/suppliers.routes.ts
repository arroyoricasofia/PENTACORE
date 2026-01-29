import { Routes } from '@angular/router';
import { SuppliersPage } from './suppliers-page/suppliers-page';
import { CreateSuppliersPage } from './create-suppliers-page/create-suppliers-page';
import { EditSuppliersPage } from './edit-suppliers-page/edit-suppliers-page';

export const SUPPLIERS_ROUTES: Routes = [
  {
    path: '',
    component: SuppliersPage,
  },
  {
    path: 'create',
    component: CreateSuppliersPage,
  },
  {
    path: 'edit/:supplier_id',
    component: EditSuppliersPage,
  },
];
