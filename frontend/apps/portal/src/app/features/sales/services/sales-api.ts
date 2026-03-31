import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';
import {SalesIndex} from '@pentacore/models';

@Injectable({
  providedIn: 'root',
})
export class SalesApiService {
  private http = inject(HttpClient);
  private base = 'sales';

  getSales(params?: { from?: string | Date; to?: string | Date }): Observable<SalesIndex> {
    const httpParams = createParams(params);
    return this.http.get<SalesIndex>(this.base, { params: httpParams });
  }
}
