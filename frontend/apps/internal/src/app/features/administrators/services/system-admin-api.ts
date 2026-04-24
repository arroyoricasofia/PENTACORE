import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CreateSystemAdminRequest, IndexPageRequest } from '@pentacore/validators';
import { User, type Meta } from '@pentacore/models';
import { Observable } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';

export interface AdminsIndexResponse {
  data: User[];
  meta: Meta;
}

export interface CreateSystemAdminResponse {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  [key: string]: unknown;
}

export interface ResetPasswordResponse {
  password: string;
}

@Injectable({
  providedIn: 'root',
})
export class SystemAdminsApiService {
  private http = inject(HttpClient);
  private base = 'system-administrators';

  getAll(params?: IndexPageRequest): Observable<AdminsIndexResponse> {
    const queryParams: Record<string, unknown> = { ...params };
    if (params?.pageSize) {
      queryParams['page_size'] = params.pageSize;
      delete queryParams['pageSize'];
    }
    const httpParams = createParams(queryParams);
    return this.http.get<AdminsIndexResponse>(this.base, { params: httpParams });
  }

  get(id: string): Observable<User> {
    return this.http.get<User>(`${this.base}/${id}`);
  }

  create(dto: CreateSystemAdminRequest): Observable<CreateSystemAdminResponse> {
    return this.http.post<CreateSystemAdminResponse>(this.base, dto);
  }

  resetPassword(id: string): Observable<ResetPasswordResponse> {
    return this.http.patch<ResetPasswordResponse>(`${this.base}/${id}/reset-password`, {});
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}
