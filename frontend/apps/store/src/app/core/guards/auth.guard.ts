import { inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../../core/services/auth-service';
import { toObservable } from '@angular/core/rxjs-interop';
import { filter, map, take } from 'rxjs';

export const authGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const platformId = inject(PLATFORM_ID);

  if (!isPlatformBrowser(platformId)) {
    return true;
  }


  if (authService.initialAppLoaded()) {
    const allowed = authService.isLoggedIn();
    return allowed ? true : router.createUrlTree(['/auth/login']);
  }

  return toObservable(authService.initialAppLoaded).pipe(
    filter(loaded => loaded),
    take(1),
    map(() => {
      const allowed = authService.isLoggedIn();
      return allowed ? true : router.createUrlTree(['/auth/login']);
    })
  );
};
