import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  CreateEmployeeRequest,
  EmployeeIndexRequest,
  EmployeeUpdateWarehouseScopeRequest,
} from '@pentacore/validators';
import { User } from '@pentacore/models';
import { Observable } from 'rxjs';
import {createParams} from '../../../shared/utils/create-params';

@Injectable({
  providedIn: 'root',
})
export class AccountsApiService {
  private http = inject(HttpClient);
  private base = 'employees';

  getAll(params?: EmployeeIndexRequest): Observable<User[]> {
    const httpParams = createParams(params);

    return this.http.get<User[]>(this.base, { params: httpParams });
  }

  get(id: string): Observable<User> {
    return this.http.get<User>(`${this.base}/${id}`);
  }

  create(dto: CreateEmployeeRequest): Observable<User> {
    return this.http.post<User>(this.base, dto);
  }

  updateRole(id: string, roleId: number): Observable<User> {
    return this.http.patch<User>(`${this.base}/${id}/update-role/${roleId}`, {});
  }

  updateWarehousePermission(id: string, dto: EmployeeUpdateWarehouseScopeRequest): Observable<User> {
    return this.http.patch<User>(`${this.base}/${id}/update-warehouse-permission`, dto);
  }

  resetPassword(id: string): Observable<string> {
    return this.http.patch<string>(`${this.base}/${id}/reset-password`, {});
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}
