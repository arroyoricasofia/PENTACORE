import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth-service';

export const entryRedirectGuard: CanActivateFn = () => {
  const router = inject(Router);
  const auth = inject(AuthService);

  const isLoggedIn = auth.isLoggedIn(); // boolean
  const user = auth.currentUser(); // contains role/userType if available

  if (!isLoggedIn) return router.createUrlTree(['/auth/login']);

  if (user?.roles?.some(r => r.roleName === 'admin')) {
    return router.createUrlTree(['/dashboard']);
  }

  if (user?.roles?.some(r => r.roleName === 'staff')) {
    return router.createUrlTree(['/orders']);
  }

  return router.createUrlTree(['/dashboard']);
};
