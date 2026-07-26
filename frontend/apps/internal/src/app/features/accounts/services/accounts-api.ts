import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Meta, Role, TemporaryRoleAssignment, User } from '@pentacore/models';
import { CreateEmployeeRequest, EmployeeIndexRequest } from '@pentacore/validators';
import { map, Observable } from 'rxjs';

interface RawRole {
  id: number;
  role_name?: string;
  roleName?: string;
  description?: string | null;
  isActive?: boolean;
  is_active?: boolean;
  createdAt?: string | null;
  created_at?: string | null;
  updatedAt?: string | null;
  updated_at?: string | null;
  [key: string]: unknown;
}

interface RawUser {
  id: string;
  email: string;
  first_name?: string | null;
  firstName?: string | null;
  last_name?: string | null;
  lastName?: string | null;
  name?: string | null;
  is_active?: boolean | null;
  isActive?: boolean | null;
  created_at?: string | null;
  createdAt?: string | null;
  last_login_at?: string | null;
  lastLogin_At?: string | null;
  lastLoginAt?: string | null;
  roles?: RawRole[] | null;
  userType?: number;
  user_type?: number;
  warehouses?: { id: string }[] | null;
  [key: string]: unknown;
}

interface RawGetAccountsResponse {
  meta: Meta;
  data: RawUser[];
}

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
export class AccountsApiService {
  private http = inject(HttpClient);
  private base = 'employees';

  getAccounts(request?: GetAccountsRequest): Observable<GetAccountsResponse> {
    let params = new HttpParams();
    if (request) {
      if (request.page) params = params.set('page', String(request.page));
      if (request.limit) params = params.set('limit', String(request.limit));
      if (request.search) params = params.set('search', request.search);
      if (request.status) params = params.set('status', request.status);

      if (request.role && request.role.length) {
        request.role.forEach(r => {
          params = params.append('role[]', String(r));
        });
      }
      if (request.scope) {
        params = params.set('scope', request.scope);
      }
      if (request.scope === 'specific' && 'warehouses' in request) {
        request.warehouses?.forEach(w => {
          params = params.append('warehouses[]', w);
        });
      }
    }

    return this.http.get<RawGetAccountsResponse>('employees', { params }).pipe(
      map(res => {
        return {
          meta: res.meta,
          data: (res.data ?? []).map((user: RawUser) => this.mapUser(user)),
        };
      })
    );
  }

  create(dto: CreateEmployeeRequest): Observable<User> {
    return this.http.post<RawUser>(this.base, dto).pipe(map(user => this.mapUser(user)));
  }

  get(id: string): Observable<User> {
    return this.http
      .get<RawUser>(`${this.base}/${id}`)
      .pipe(map(user => this.mapUser(user)));
  }

  updateAccount(id: string, data: Partial<User>): Observable<User> {
    return this.http
      .patch<RawUser>(`${this.base}/${id}`, data)
      .pipe(map(user => this.mapUser(user)));
  }

  setActive(id: string): Observable<void> {
    return this.http.patch<void>(`${this.base}/${id}/set-active`, {});
  }

  setInactive(id: string): Observable<void> {
    return this.http.patch<void>(`${this.base}/${id}/set-inactive`, {});
  }

  resetPassword(id: string): Observable<{ password: string }> {
    return this.http.patch<{ password: string }>(`${this.base}/${id}/reset-password`, {});
  }

  updateRole(id: string, roleId: number): Observable<User> {
    return this.http
      .patch<RawUser>(`${this.base}/${id}/update-role/${roleId}`, {})
      .pipe(map(user => this.mapUser(user)));
  }

  getTemporaryRoles(
    id: string,
    queryParams?: { page?: number; perPage?: number; status?: 'active' | 'inactive' }
  ): Observable<{ data: TemporaryRoleAssignment[]; meta?: Meta }> {
    let params = new HttpParams();
    if (queryParams?.page) params = params.set('page', queryParams.page);
    if (queryParams?.perPage) params = params.set('perPage', queryParams.perPage);
    if (queryParams?.status) params = params.set('status', queryParams.status);

    return this.http
      .get<{ data: TemporaryRoleAssignment[]; meta?: Meta }>(
        `${this.base}/${id}/temporary-role-assignments`,
        { params }
      )
      .pipe(
        map(response => {
          const raw = response.data ?? (response as unknown as TemporaryRoleAssignment[]);
          const list = Array.isArray(raw) ? raw : [];
          return {
            data: list.map(a => ({
              ...(a as unknown as TemporaryRoleAssignment),
              status: a.revokedAt
                ? 'revoked'
                : a.expiresAt && new Date(a.expiresAt) <= new Date()
                ? 'expired'
                : 'active',
            })),
            meta: response.meta,
          };
        })
      );
  }

  assignTemporaryRole(
    id: string,
    dto: { roleId: number; durationMinutes?: number; expiresAt?: string; reason?: string }
  ): Observable<TemporaryRoleAssignment> {
    return this.http
      .post<{ data: TemporaryRoleAssignment }>(`${this.base}/${id}/temporary-role-assignments`, dto)
      .pipe(map(response => response.data ?? (response as unknown as TemporaryRoleAssignment)));
  }

  updateTemporaryRole(
    id: string,
    assignmentId: string,
    dto: { durationMinutes?: number; expiresAt?: string; reason?: string }
  ): Observable<TemporaryRoleAssignment> {
    return this.http
      .patch<{ data: TemporaryRoleAssignment }>(
        `${this.base}/${id}/temporary-role-assignments/${assignmentId}`,
        dto
      )
      .pipe(map(response => response.data ?? (response as unknown as TemporaryRoleAssignment)));
  }

  revokeTemporaryRole(
    id: string,
    assignmentId: string,
    reason?: string
  ): Observable<TemporaryRoleAssignment> {
    return this.http
      .post<{ data: TemporaryRoleAssignment }>(
        `${this.base}/${id}/temporary-role-assignments/${assignmentId}/revoke`,
        { reason }
      )
      .pipe(map(response => response.data ?? (response as unknown as TemporaryRoleAssignment)));
  }

  private mapUser(user: RawUser): User {
    const firstName = user.first_name ?? user.firstName ?? '';
    const lastName = user.last_name ?? user.lastName ?? '';
    return {
      ...(user as unknown as User),
      firstName,
      lastName,
      name: user.name ?? `${firstName} ${lastName}`.trim(),
      roles: (user.roles ?? []).map((r: RawRole) => ({
        ...(r as unknown as Role),
        roleName: r.role_name ?? r.roleName ?? '',
      })),
      warehouseAccess: (user.warehouses ?? []).map(w => w.id),
      isActive: !!(user.is_active ?? user.isActive),
      createdAt: user.created_at ?? user.createdAt ?? null,
      lastLoginAt: user.last_login_at ?? user.lastLogin_At ?? user.lastLoginAt ?? null,
    };
  }
}
