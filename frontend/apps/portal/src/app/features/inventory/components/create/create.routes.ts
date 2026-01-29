import { Routes } from '@angular/router';
import { CreateProduct } from './create-product/create-product';
import { CreateCategory } from './create-category/create-category';

export const CREATE_ROUTES: Routes = [
  {
    path: 'product',
    component: CreateProduct,
  },
  {
    path: 'category',
    component: CreateCategory,
  },
];
