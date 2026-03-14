import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth-service';

export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const user = auth.currentUser();

  if (!auth.isLoggedIn()) return true;

  if (user?.roles?.some(r => r.roleName === 'staff')) {
    return router.createUrlTree(['/orders']);
  }

  return router.createUrlTree(['/dashboard']);
};

