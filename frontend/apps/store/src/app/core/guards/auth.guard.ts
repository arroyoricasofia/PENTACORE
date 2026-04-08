import { inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../../core/services/auth-service';

export const authGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const platformId = inject(PLATFORM_ID);

  if (authService.isLoggedIn()) {
    return true;
  }

  // Gracefully handle Server-Side Rendering (SSR). If not on a browser, 
  // allow the route to render instead of forcing an immediate 302 redirect.
  // The actual auth check will be enforced once the browser hydrates.
  if (!isPlatformBrowser(platformId)) {
    return true; 
  }

  return router.createUrlTree(['/auth/login']);
};
