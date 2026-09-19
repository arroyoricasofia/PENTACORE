import {
  HttpEvent,
  HttpInterceptorFn,
  HttpResponse,
  HttpErrorResponse,
} from '@angular/common/http';
import { catchError, map, throwError } from 'rxjs';
import { inject } from '@angular/core';
import { MessageService } from 'primeng/api';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth-service';
import { RateLimitService } from '../services/rate-limit.service';

export const apiResponseInterceptor: HttpInterceptorFn = (req, next) => {
  const messageService = inject(MessageService);
  const router = inject(Router);
  const authService = inject(AuthService);
  const rateLimitService = inject(RateLimitService);

  return next(req).pipe(
    map((event: HttpEvent<unknown>) => {
      if (event instanceof HttpResponse && isDataWrapped(event.body)) {
        return event.clone({ body: event.body.data });
      }
      return event;
    }),
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401) {
        const isAuthEndpoint =
          req.url.includes('auth/status') ||
          req.url.includes('csrf-token') ||
          req.url.includes('employee/login') ||
          req.url.includes('auth/two-factor') ||
          req.url.includes('auth/validate-reset-token') ||
          req.url.includes('auth/check-email');

        if (!isAuthEndpoint) {
          authService.clearSession();
          const currentUrl = router.url;
          if (!currentUrl.startsWith('/auth')) {
            router.navigate(['/auth/login'], {
              queryParams: currentUrl && currentUrl !== '/' ? { returnUrl: currentUrl } : undefined,
            });
            messageService.add({
              severity: 'warn',
              summary: 'Session Expired',
              detail: 'Your session has expired or you are not logged in. Please log in to continue.',
              life: 5000,
            });
          }
        }
      } else if (error.status === 429) {
        const wasAlreadyLimited = rateLimitService.isRateLimited();
        const retryAfterRaw = error.headers.get('Retry-After');
        const retryAfterSeconds = retryAfterRaw ? parseInt(retryAfterRaw, 10) : 60;
        const safeSeconds = isNaN(retryAfterSeconds) ? 60 : retryAfterSeconds;

        rateLimitService.setRateLimit(safeSeconds);

        if (!wasAlreadyLimited) {
          messageService.add({
            severity: 'warn',
            summary: 'Rate Limited',
            detail: `Too many requests. Please wait ${safeSeconds}s before trying again.`,
            life: 5000,
          });
        }
      }
      return throwError(() => error);
    })
  );
};

function isDataWrapped(body: unknown): body is { data: unknown } {
  return typeof body === 'object' && body !== null && 'data' in body && !('meta' in body);
}
