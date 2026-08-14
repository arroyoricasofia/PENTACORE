import { inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth-service';
import { UserType } from '@pentacore/models';
import { toObservable } from '@angular/core/rxjs-interop';
import { filter, map, take } from 'rxjs';

export const customerOnlyGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const platformId = inject(PLATFORM_ID);

  if (!isPlatformBrowser(platformId)) {
    return true;
  }


  const evaluateGuard = () => {
    if (!authService.isLoggedIn()) {
      return true;
    }

    const userType = authService.userType();

    if (userType === UserType.CUSTOMER || userType === UserType.GUEST_CUSTOMER) {
      return true;
    }

    return router.createUrlTree(['/error/unauthorized']);
  };

  if (authService.initialAppLoaded()) {
    return evaluateGuard();
  }

  return toObservable(authService.initialAppLoaded).pipe(
    filter(loaded => loaded),
    take(1),
    map(() => {
      return evaluateGuard();
    })
  );
};
