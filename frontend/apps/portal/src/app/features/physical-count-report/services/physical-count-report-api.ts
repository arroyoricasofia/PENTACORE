import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  CreatePhysicalCountReportRequest,
  PhysicalCountReportIndexRequest,
} from '@pentacore/validators';
import { PhysicalCountReport } from '@pentacore/models';
import { Observable } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';

@Injectable({
  providedIn: 'root',
})
export class PhysicalCountReportApiService {
  private base = 'warehouses';
  private http = inject(HttpClient);

  private url(warehouseId: string, id?: string): string {
    const base = `${this.base}/${warehouseId}/physical-count-reports`;
    return id !== undefined ? `${base}/${id}` : base;
  }

  getAll(warehouseId: string, page?: number): Observable<PhysicalCountReport[]> {
    const httpParams = createParams(page ? { page } : undefined);
    return this.http.get<PhysicalCountReport[]>(this.url(warehouseId), { params: httpParams });
  }

  get(warehouseId: string, id: string, params?: PhysicalCountReportIndexRequest): Observable<PhysicalCountReport> {
    const httpParams = createParams(params);
    return this.http.get<PhysicalCountReport>(this.url(warehouseId, id), { params: httpParams });
  }

  create(warehouseId: string, dto: CreatePhysicalCountReportRequest): Observable<PhysicalCountReport> {
    return this.http.post<PhysicalCountReport>(this.url(warehouseId), dto);
  }
}
