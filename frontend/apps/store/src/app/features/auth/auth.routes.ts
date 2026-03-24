import { Routes } from '@angular/router';
import { LoginPage } from './components/login-page/login-page';
import { RegisterPage } from './components/register-page/register-page';
import {ResetPasswordPage} from './components/reset-password-page/reset-password-page';
import {resetPasswordGuard} from './guards/reset-password.guard';

export const AUTH_ROUTES: Routes = [
  {
    path: 'login',
    component: LoginPage,
  },
  {
    path: 'register',
    component: RegisterPage,
  },
  {
    path: 'reset-password',
    component: ResetPasswordPage,
    canActivate: [resetPasswordGuard],
  },
];
