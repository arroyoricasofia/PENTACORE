import { Routes } from '@angular/router';
import { ProductsPage } from './components/products-page/products-page';
import { ProductDetailsPage } from './components/product-details-page/product-details-page';
import { CreateProduct } from './components/create-product/create-product';
import { CreateProductDetails } from './components/create-product/create-product-details/create-product-details';

export const PRODUCTS_ROUTES: Routes = [
  {
    path: '',
    component: ProductsPage,
  },
  {
    path: 'details',
    component: ProductDetailsPage,
  },
  {
    path: 'create',
    component: CreateProduct,
  },
  {
    path: 'create/details',
    component: CreateProductDetails,
  },
];
