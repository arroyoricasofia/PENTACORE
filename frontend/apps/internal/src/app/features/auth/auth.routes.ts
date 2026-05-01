import { Routes } from '@angular/router';
import { LoginPage } from './components/login-page/login-page';
import { TwoFactorPage } from './components/two-factor-page/two-factor-page';
import { VerifyEmailPage } from './components/verify-email-page/verify-email-page';

export const AUTH_ROUTES: Routes = [
  {
    path: 'login',
    component: LoginPage,
  },
  {
    path: 'two-factor',
    component: TwoFactorPage,
  },
  {
    path: 'verify-email',
    component: VerifyEmailPage,
  },
];
