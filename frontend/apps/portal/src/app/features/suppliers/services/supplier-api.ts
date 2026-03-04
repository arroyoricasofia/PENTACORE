import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  CreateSupplierRequest,
  SuppliersIndexRequestRaw,
  UpdateSupplierRequest,
} from '@pentacore/validators';
import { Supplier } from '@pentacore/models';
import { Observable } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';

@Injectable({
  providedIn: 'root',
})
export class SupplierApiService {
  private http = inject(HttpClient);
  private base = 'suppliers';

  getAll(params?: SuppliersIndexRequestRaw): Observable<Supplier[]> {
    const httpParams = createParams(params);
    return this.http.get<Supplier[]>(this.base, { params: httpParams });
  }

  get(id: string): Observable<Supplier> {
    return this.http.get<Supplier>(`${this.base}/${id}`);
  }

  create(dto: CreateSupplierRequest): Observable<Supplier> {
    return this.http.post<Supplier>(this.base, dto);
  }

  update(id: string, dto: UpdateSupplierRequest): Observable<Supplier> {
    return this.http.patch<Supplier>(`${this.base}/${id}`, dto);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}
