import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth-service';
import { UserType } from '@pentacore/models';

export const roleGuard: CanActivateFn = (route) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const allowedRoles = route.data['roles'] as UserType[];

  if (allowedRoles && allowedRoles.length > 0) {
    // hasRole returns a computed signal, so we must invoke it to get the value
    if (authService.hasRole(...allowedRoles)()) {
      return true;
    }
  }

  router.navigate(['/error/unauthorized']);
  return false;
};
