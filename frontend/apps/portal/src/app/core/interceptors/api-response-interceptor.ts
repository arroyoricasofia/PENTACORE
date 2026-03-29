import { HttpEvent, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { map } from 'rxjs';

export const apiResponseInterceptor: HttpInterceptorFn = (req, next) => {
  return next(req).pipe(
    map((event: HttpEvent<unknown>) => {
      if (
        event instanceof HttpResponse &&
        isDataWrapped(event.body)
      ) {
        return event.clone({ body: event.body.data });
      }
      return event;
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
