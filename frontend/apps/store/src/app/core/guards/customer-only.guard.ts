import { inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth-service';
import { UserType } from '@pentacore/models';

export const customerOnlyGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const platformId = inject(PLATFORM_ID);

  // If SSR, let it load and validate on the browser
  if (!isPlatformBrowser(platformId)) {
    return true;
  }

  // Allow anonymous users (guests) to view the cart or proceed to checkout
  // (checkout flow itself handles guest-login transition if needed).
  if (!authService.isLoggedIn()) {
    return true;
  }

  const userType = authService.userType();

  // Allow only CUSTOMER and GUEST_CUSTOMER
  if (userType === UserType.CUSTOMER || userType === UserType.GUEST_CUSTOMER) {
    return true;
  }

  // Redirect employees/staff/admins to the unauthorized error page
  return router.createUrlTree(['/error/unauthorized']);
};
