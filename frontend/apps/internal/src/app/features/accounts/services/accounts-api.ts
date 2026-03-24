import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Meta, User } from '@pentacore/models';
import { EmployeeIndexRequest } from '@pentacore/validators';
import { Observable } from 'rxjs';

export interface GetAccountsResponse {
  meta: Meta;
  data: User[];
}

export type GetAccountsRequest = EmployeeIndexRequest & {
  search?: string;
  status?: string;
  limit?: number;
};

@Injectable({
  providedIn: 'root',
})
export class AccountsApi {
  private http = inject(HttpClient);

  getAccounts(request?: GetAccountsRequest): Observable<GetAccountsResponse> {
    let params = new HttpParams();
    if (request) {
      if (request.page)   params = params.set('page',   String(request.page));
      if (request.limit)  params = params.set('limit',  String(request.limit));
      if (request.search) params = params.set('search', request.search);
      if (request.status) params = params.set('status', request.status);

      // Essential params the backend schema strictly requires for filtering
      if (request.role && request.role.length) {
        request.role.forEach((r) => {
          params = params.append('role[]', String(r));
        });
      }
      if (request.scope) {
        params = params.set('scope', request.scope);
      }
      if (request.scope === 'specific' && 'warehouses' in request) {
        request.warehouses.forEach((w) => {
          params = params.append('warehouses[]', w);
        });
      }
    }

    return this.http.get<GetAccountsResponse>('employees', { params });
  }

  updateAccount(id: string, data: Partial<User>): Observable<User> {
    return this.http.patch<User>(`employees/${id}`, data);
  }

  deactivateAccount(id: string): Observable<void> {
    return this.http.patch<void>(`employees/${id}/deactivate`, {});
  }

  reactivateAccount(id: string): Observable<void> {
    return this.http.patch<void>(`employees/${id}/reactivate`, {});
  }

  setActive(id: string): Observable<void> {
    return this.http.patch<void>(`employees/${id}/set-active`, {});
  }

  setInactive(id: string): Observable<void> {
    return this.http.patch<void>(`employees/${id}/set-inactive`, {});
  }
}
