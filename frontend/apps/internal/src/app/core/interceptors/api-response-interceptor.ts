import { HttpEvent, HttpInterceptorFn, HttpResponse, HttpErrorResponse } from '@angular/common/http';
import { catchError, map, throwError } from 'rxjs';
import { inject } from '@angular/core';
import { MessageService } from 'primeng/api';

export const apiResponseInterceptor: HttpInterceptorFn = (req, next) => {
  const messageService = inject(MessageService);

  return next(req).pipe(
    map((event: HttpEvent<unknown>) => {
      if (
        event instanceof HttpResponse &&
        isDataWrapped(event.body)
      ) {
        return event.clone({ body: event.body.data });
      }
      return event;
    }),
    catchError((error: HttpErrorResponse) => {
      if (error.status === 429) {
        messageService.add({
          severity: 'warn',
          summary: 'Too Many Requests',
          detail: 'You are making too many requests. Please slow down and try again later.',
          life: 5000,
        });
      }
      return throwError(() => error);
    })
  );
};

function isDataWrapped(body: unknown): body is { data: unknown } {
  return (
    typeof body === 'object' &&
    body !== null &&
    'data' in body &&
    !('meta' in body)
  );
}
