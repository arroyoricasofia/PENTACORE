import { Routes } from '@angular/router';
import { FacebookPages } from './components/facebook-pages/facebook-pages';
import { CreateFacebookPage } from './components/create-facebook-page/create-facebook-page';
import { EditFacebookPage } from './components/edit-facebook-page/edit-facebook-page';

export const FACEBOOK_PAGES_ROUTES: Routes = [
  {
    path: '',
    component: FacebookPages,
  },
  {
    path: 'create',
    component: CreateFacebookPage,
  },
  {
    path: 'edit/:id',
    component: EditFacebookPage,
  },
];
