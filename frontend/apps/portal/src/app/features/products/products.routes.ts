import { Routes } from '@angular/router';
import { ProductsPage } from './components/products-page/products-page';
import { ProductDetailsPage } from './components/product-details-page/product-details-page';
import { CreateProduct } from './components/create-product/create-product';
import { ProductInfoContainer } from './components/product-info-container/product-info-container';
import { ProductListingPage } from './components/product-listing-page/product-listing-page';
import { ProductImagesPage } from './components/product-images-page/product-images-page';

export const PRODUCTS_ROUTES: Routes = [
  {
    path: '',
    component: ProductsPage,
  },
  {
    path: 'create',
    component: CreateProduct,
  },
  {
    path: ':id',
    component: ProductInfoContainer,
    children: [
      {
        path: '',
        redirectTo: 'details',
        pathMatch: 'full',
      },
      {
        path: 'details',
        component: ProductDetailsPage,
      },
      {
        path: 'listing',
        component: ProductListingPage,
      },
      {
        path: 'images',
        component: ProductImagesPage,
      },
    ],
  },
];
