import { Routes } from '@angular/router';
import { SuppliersPage } from './components/suppliers-page/suppliers-page';
import { CreateSuppliersPage } from './components/create-suppliers-page/create-suppliers-page';
import { EditSuppliersPage } from './components/edit-suppliers-page/edit-suppliers-page';
import {SupplierDetailsPage} from './components/supplier-details-page/supplier-details-page';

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
    path: ':supplier_id/edit',
    component: EditSuppliersPage,
  },
  {
    path: ':supplier_id',
    component: SupplierDetailsPage,
  },
];

