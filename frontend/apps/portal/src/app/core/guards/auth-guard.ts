import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth-service';
import { inject } from '@angular/core';
import { UserType } from '@pentacore/models';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isLoggedIn()) {
    return router.createUrlTree(['/auth/login']);
  }

  const userType = auth.userType();
  if (
    userType === UserType.EMPLOYEE ||
    userType === UserType.ROOT ||
    userType === UserType.SYSTEM_ADMIN
  ) {
    return true;
  }

  return router.createUrlTree(['/error/unauthorized']);
};
