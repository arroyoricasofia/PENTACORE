import {
  HttpEvent,
  HttpInterceptorFn,
  HttpResponse,
  HttpErrorResponse,
} from '@angular/common/http';
import { catchError, map, throwError } from 'rxjs';
import { inject } from '@angular/core';
import { MessageService } from 'primeng/api';
import { RateLimitService } from '../services/rate-limit.service';

export const apiResponseInterceptor: HttpInterceptorFn = (req, next) => {
  const messageService = inject(MessageService);
  const rateLimitService = inject(RateLimitService);

  return next(req).pipe(
    map((event: HttpEvent<unknown>) => {
      if (event instanceof HttpResponse && isDataWrapped(event.body)) {
        return event.clone({ body: event.body.data });
      }
      return event;
    }),
    catchError((error: HttpErrorResponse) => {
      if (error.status === 429) {
        const wasAlreadyLimited = rateLimitService.isRateLimited();

        // Parse Retry-After header (seconds); default to 60 if absent
        const retryAfterRaw = error.headers.get('Retry-After');
        const retryAfterSeconds = retryAfterRaw ? parseInt(retryAfterRaw, 10) : 60;
        const safeSeconds = isNaN(retryAfterSeconds) ? 60 : retryAfterSeconds;

        rateLimitService.setRateLimit(safeSeconds);

        // Only show toast if we weren't already rate-limited (avoid toast spam)
        if (!wasAlreadyLimited) {
          messageService.add({
            severity: 'info',
            summary: 'High Demand',
            detail: `Products will reload automatically in ${safeSeconds} seconds.`,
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
