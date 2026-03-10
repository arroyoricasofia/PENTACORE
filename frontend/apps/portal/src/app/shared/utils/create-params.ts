import {HttpParams} from '@angular/common/http';

export function createParams(params?: object) {
  let httpParams = new HttpParams();

  const entries = params ? Object.entries(params) : [];

  entries.forEach(([key, value]) => {
    if (value === undefined || value === null) return;

    if (Array.isArray(value)) {
      value.forEach((v) => {
        httpParams = httpParams.append(`${key}[]`, String(v));
      });
    } else {
      httpParams = httpParams.set(key, String(value));
    }
  });

  return httpParams;
}
