import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth-service';
import { inject } from '@angular/core';
import { UserType } from '@pentacore/models';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (auth.isLoggedIn()) {
    const userType = auth.userType();
    if (userType === UserType.ROOT || userType === UserType.SYSTEM_ADMIN) {
      return true;
    }
    // Block access for non-system admins (like owner, administrator, staff)
    return router.createUrlTree(['/404']);
  }

  return router.createUrlTree(['/404']);
};
