import { Routes } from '@angular/router';
import { CustomerDetailsPage } from './components/customer-details-page/customer-details-page';
import { CreateCustomer } from './components/create-customer/create-customer';
import { CustomersPage } from './components/customers-page/customers-page';

export const CUSTOMERS_ROUTES: Routes = [
  {
    path: '',
    children: [
      {
        path: '',
        redirectTo: 'all',
        pathMatch: 'full',
      },
      {
        path: 'all',
        component: CustomersPage,
      },
      {
        path: 'registered',
        component: CustomersPage,
      },
      {
        path: 'guest',
        component: CustomersPage,
      },
      {
        path: 'create-guest-customer',
        component: CreateCustomer,
      },
      {
        path: ':customer_id',
        component: CustomerDetailsPage,
      },
    ],
  },
];
