import { Routes } from '@angular/router';
import { CustomerDetailsPage } from './components/customer-details-page/customer-details-page';
import { CustomersPage } from './components/customers-page/customers-page';

export const CUSTOMERS_ROUTES: Routes = [
  {
    path: '',
    component: CustomersPage,
  },
  {
    path: ':customer_id',
    component: CustomerDetailsPage,
  },
];
