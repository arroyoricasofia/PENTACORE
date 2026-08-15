// core/interceptors/ssr-cookie.interceptor.ts
import { inject, REQUEST } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';

export const ssrCookieInterceptor: HttpInterceptorFn = (req, next) => {
  const serverRequest = inject(REQUEST, { optional: true });
  const cookieHeader = serverRequest?.headers.get('cookie');

  if (cookieHeader) {
    req = req.clone({
      setHeaders: { cookie: cookieHeader },
    });
  }

  return next(req);
};