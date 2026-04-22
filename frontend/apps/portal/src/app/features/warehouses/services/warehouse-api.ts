import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  WarehouseCreateRequest,
  WarehouseIndexParams,
  WarehouseStaffRequest,
  WarehouseUpdateRequest,
} from '@pentacore/validators';
import { Warehouse, User, Meta } from '@pentacore/models';
import { Observable } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';

export interface WarehousePageResponse {
  data: Warehouse[];
  meta: Meta;
}

@Injectable({
  providedIn: 'root',
})
export class WarehouseApiService {
  private http = inject(HttpClient);
  private base = 'warehouses';

  getAll(params?: WarehouseIndexParams): Observable<Warehouse[]> {
    const httpParams = createParams(params);
    return this.http.get<Warehouse[]>(this.base, { params: httpParams });
  }

  getForFulfillment(): Observable<Warehouse[]> {
    return this.http.get<Warehouse[]>(`${this.base}/for-fulfillment`);
  }

  getById(id: string): Observable<{ warehouse: Warehouse; staff: User[] }> {
    return this.http.get<{ warehouse: Warehouse; staff: User[] }>(`${this.base}/${id}`);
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
}
