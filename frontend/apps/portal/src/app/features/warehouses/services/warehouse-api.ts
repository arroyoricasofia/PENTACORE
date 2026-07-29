import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import {
  WarehouseCreateRequest,
  WarehouseIndexParams,
  WarehouseStaffRequest,
  WarehouseUpdateRequest,
} from '@pentacore/validators';
import { Warehouse, User, Meta } from '@pentacore/models';
import { map, Observable } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';

export interface WarehousePageResponse {
  data: Warehouse[];
  meta: Meta;
}

type WarehouseListResponse = WarehousePageResponse | Warehouse[];

@Injectable({
  providedIn: 'root',
})
export class WarehouseApiService {
  private http = inject(HttpClient);
  private base = 'warehouses';

  getAll(params?: WarehouseIndexParams): Observable<Warehouse[]> {
    const httpParams = createParams(params);
    return this.http.get<WarehouseListResponse>(this.base, { params: httpParams }).pipe(
      map(res => {
        if (Array.isArray(res)) {
          return res;
        }
        if ('data' in res && Array.isArray(res.data)) {
          return res.data;
        }
        return [];
      })
    );
  }

  getForFulfillment(): Observable<Warehouse[]> {
    return this.http.get<WarehouseListResponse>(`${this.base}/for-fulfillment`).pipe(
      map(res => {
        if (Array.isArray(res)) return res;
        if (res && 'data' in res && Array.isArray(res.data)) return res.data;
        return [];
      })
    );
  }

  getById(
    id: string,
    includeAllScope = false
  ): Observable<{ warehouse: Warehouse; staff: User[] }> {
    const params = includeAllScope ? new HttpParams().set('includeAllScope', 'true') : undefined;
    return this.http.get<{ warehouse: Warehouse; staff: User[] }>(`${this.base}/${id}`, { params });
  }

  create(dto: WarehouseCreateRequest): Observable<Warehouse> {
    return this.http.post<Warehouse>(this.base, dto);
  }

  update(id: string, dto: WarehouseUpdateRequest): Observable<Warehouse> {
    return this.http.patch<Warehouse>(`${this.base}/${id}`, dto);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  restore(id: string): Observable<void> {
    return this.http.patch<void>(`${this.base}/${id}/restore`, null);
  }

  toggleStatus(id: string): Observable<Warehouse> {
    return this.http.patch<Warehouse>(`${this.base}/${id}/toggle-status`, {});
  }

  assignStaff(id: string, dto: WarehouseStaffRequest): Observable<Warehouse> {
    return this.http.patch<Warehouse>(`${this.base}/${id}/assign`, dto);
  }

  setDefault(id: string): Observable<void> {
    return this.http.patch<void>(`${this.base}/${id}/default`, {});
  }

  getMyWarehouses(): Observable<Warehouse[]> {
    return this.http.get<WarehouseListResponse>(`${this.base}/mine`).pipe(
      map(res => {
        if (Array.isArray(res)) {
          return res;
        }
        if (res && 'data' in res && Array.isArray(res.data)) {
          return res.data;
        }
        return [];
      })
    );
  }
}
