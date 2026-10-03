import { Routes } from '@angular/router';
import { LoginPage } from './components/login-page/login-page';
import { RegisterPage } from './components/register-page/register-page';
import { ResetPasswordPage } from './components/reset-password-page/reset-password-page';
import { ForgotPasswordPage } from './components/forgot-password-page/forgot-password-page';
import { resetPasswordGuard } from './guards/reset-password.guard';
import { TwoFactorPage } from './components/two-factor-page/two-factor-page';
import { VerifyEmailPage } from './components/verify-email-page/verify-email-page';
import { guestGuard } from '../../core/guards/guest.guard';

export const AUTH_ROUTES: Routes = [
  {
    path: 'login',
    component: LoginPage,
    canActivate: [guestGuard],
  },
  {
    path: 'register',
    component: RegisterPage,
    canActivate: [guestGuard],
  },
  {
    path: 'forgot-password',
    component: ForgotPasswordPage,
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
