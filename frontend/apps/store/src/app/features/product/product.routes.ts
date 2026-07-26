import { Routes } from '@angular/router';
import { ProductPage } from './components/product-page/product-page';
import { productResolver } from './services/product.resolver';

export const PRODUCT_ROUTES: Routes = [
  {
    path: '',
    resolve: { product: productResolver },
    component: ProductPage,
  },
];
