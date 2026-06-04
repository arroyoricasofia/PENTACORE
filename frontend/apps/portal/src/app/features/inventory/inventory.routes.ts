import { Routes } from '@angular/router';
import { InventoryPage } from './components/inventory-page/inventory-page';
import { InventoryContainer } from './components/inventory-container/inventory-container';
import { StockMovementsPage } from './components/stock-movements-page/stock-movements-page';
import { WarehouseConfigurationPage } from './components/warehouse-configuration-page/warehouse-configuration-page';
// import {PhysicalCountsPage} from './components/physical-counts-page/physical-counts-page';

export const INVENTORY_ROUTES: Routes = [
  {
    path: '',
    component: InventoryContainer,
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'inventory',
      },
      {
        path: 'inventory',
        component: InventoryPage,
      },
      {
        path: 'movements',
        component: StockMovementsPage,
      },
      {
        path: 'configuration',
        component: WarehouseConfigurationPage,
      },
      // {
      //   path: 'counting',
      //   component: PhysicalCountsPage,
      // },
    ],
  },
];
