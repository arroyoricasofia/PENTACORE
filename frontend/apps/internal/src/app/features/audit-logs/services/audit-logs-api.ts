import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { IndexPageRequest } from '@pentacore/validators';
import { AuditLog, type Meta } from '@pentacore/models';
import { Observable } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';

export interface AuditLogsIndexResponse {
  data: AuditLog[];
  meta: Meta;
}

@Injectable({
  providedIn: 'root',
})
export class AuditLogsApiService {
  private http = inject(HttpClient);
  private base = 'audit-logs';

  getAll(params?: IndexPageRequest): Observable<AuditLogsIndexResponse> {
    const queryParams: Record<string, unknown> = { ...params };
    if (params?.pageSize) {
      queryParams['page_size'] = params.pageSize;
      delete queryParams['pageSize'];
    }
    const httpParams = createParams(queryParams);
    return this.http.get<AuditLogsIndexResponse>(this.base, { params: httpParams });
  }

  get(id: number): Observable<AuditLog> {
    return this.http.get<AuditLog>(`${this.base}/${id}`);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}
