import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { RoleCreateRequest, RoleUpdateRequest } from '@pentacore/validators';
import { Role, Permission } from '@pentacore/models';

@Injectable({
  providedIn: 'root',
})
export class RolesApiService {
  private http = inject(HttpClient);
  private base = 'roles';
  private permissionsBase = 'permissions';

  getPermissions(): Observable<Permission[]> {
    return this.http.get<Permission[]>(this.permissionsBase);
  }

  getAll(): Observable<Role[]> {
    return this.http.get<Role[]>(this.base);
  }

  get(id: number): Observable<Role> {
    return this.http.get<Role>(`${this.base}/${id}`);
  }

  create(dto: RoleCreateRequest): Observable<Role> {
    return this.http.post<Role>(this.base, dto);
  }

  update(id: number, dto: RoleUpdateRequest): Observable<Role> {
    return this.http.patch<Role>(`${this.base}/${id}`, dto);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}
