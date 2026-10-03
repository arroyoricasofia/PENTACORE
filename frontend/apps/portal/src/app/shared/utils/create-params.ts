import { HttpParams } from '@angular/common/http';

export function createParams(params?: object) {
  let httpParams = new HttpParams();

  function addParams(obj: object, prefix = '') {
    const entries = Object.entries(obj);
    entries.forEach(([key, value]) => {
      if (value === undefined || value === null) return;

      const paramKey = prefix ? `${prefix}[${key}]` : key;

      if (Array.isArray(value)) {
        value.forEach(v => {
          if (v === undefined || v === null || v === 'null' || v === 'undefined' || v === '') return;
          httpParams = httpParams.append(`${paramKey}[]`, String(v));
        });
      } else if (typeof value === 'object' && !(value instanceof Date)) {
        addParams(value, paramKey);
      } else {
        httpParams = httpParams.set(
          paramKey,
          value instanceof Date ? value.toISOString() : String(value)
        );
      }
    });
  }

  if (params) addParams(params);

  return httpParams;
}
