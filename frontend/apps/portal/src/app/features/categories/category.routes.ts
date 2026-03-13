import { Routes } from '@angular/router';
import { CategoriesPage } from './components/categories-page/categories-page';
import { CategoryDetailsPage } from './components/category-details-page/category-details-page';
import { CreateCategory } from './components/create-category/create-category';

export const CATEGORY_ROUTES: Routes = [
  {
    path: '',
    component: CategoriesPage,
  },
  {
    path: ':category-id/details',
    component: CategoryDetailsPage,
  },
  {
    path: 'create',
    component: CreateCategory,
  },
];
