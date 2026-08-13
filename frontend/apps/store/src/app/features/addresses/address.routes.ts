import { Routes } from '@angular/router';
import {AddressesPage} from './components/addresses-page/addresses-page';
import { CreateAddressPage } from './components/create-address-page/create-address-page';
import {AddressDetailsPage} from './components/address-details-page/address-details-page';

export const ADDRESS_ROUTES: Routes = [
  {
    path: '',
    component: AddressesPage,
  },
  {
    path: 'create',
    component: CreateAddressPage,
  },
  {
    path: ':id',
    component: AddressDetailsPage,
  },
];
