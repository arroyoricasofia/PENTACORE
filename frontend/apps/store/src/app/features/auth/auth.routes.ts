import { Routes } from '@angular/router';
import { LoginPage } from './components/login-page/login-page';
import { RegisterPage } from './components/register-page/register-page';
import { ResetPasswordPage } from './components/reset-password-page/reset-password-page';
import { resetPasswordGuard } from './guards/reset-password.guard';
import { TwoFactorPage } from './components/two-factor-page/two-factor-page';
import { VerifyEmailPage } from './components/verify-email-page/verify-email-page';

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
    path: 'two-factor',
    component: TwoFactorPage,
  },
  {
    path: 'reset-password',
    component: ResetPasswordPage,
    canActivate: [resetPasswordGuard],
  },
  {
    path: 'verify-email',
    component: VerifyEmailPage,
  },
];

