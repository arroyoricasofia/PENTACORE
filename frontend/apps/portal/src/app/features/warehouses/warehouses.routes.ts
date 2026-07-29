import { Routes } from '@angular/router';
import { WarehousePage } from './components/warehouse-page/warehouse-page';
import { CreateWarehouse } from './components/create-warehouse/create-warehouse';
import { WarehouseDetailsPage } from './components/warehouse-details-page/warehouse-details-page';
import { EditWarehousePage } from './components/edit-warehouse-page/edit-warehouse-page';

export const WAREHOUSES_ROUTES: Routes = [
  {
    path: '',
    component: WarehousePage,
  },
  {
    path: 'create',
    component: CreateWarehouse,
  },
  {
    path: 'edit/:warehouse_id',
    component: EditWarehousePage,
  },
  {
    path: ':warehouse_id',
    component: WarehouseDetailsPage,
  },
];
