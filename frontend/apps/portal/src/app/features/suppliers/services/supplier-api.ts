import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  CreateSupplierRequestRaw,
  SuppliersIndexRequestRaw,
  UpdateSupplierRequest,
} from '@pentacore/validators';
import { Supplier, Meta, PurchaseOrderType } from '@pentacore/models';
import { Observable, map } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';

interface SupplierPageResponse {
  meta: Meta;
  data: Supplier[];
}

@Injectable({
  providedIn: 'root',
})
export class SupplierApiService {
  private http = inject(HttpClient);
  private base = 'suppliers';

  getAll(params?: SuppliersIndexRequestRaw): Observable<{ suppliers: Supplier[]; meta: Meta }> {
    const httpParams = createParams(params);
    return this.http
      .get<SupplierPageResponse>(this.base, { params: httpParams })
      .pipe(map(res => ({ suppliers: res.data, meta: res.meta })));
  }

  getNames(type?: PurchaseOrderType): Observable<{ data: { id: string; name: string }[] }> {
    const httpParams = createParams({ type });
    return this.http.get<{ data: { id: string; name: string }[] }>(`${this.base}/names`, { params: httpParams });
  }

  get(id: string): Observable<Supplier> {
    return this.http.get<Supplier>(`${this.base}/${id}`);
  }

  create(dto: CreateSupplierRequestRaw): Observable<Supplier> {
    return this.http.post<Supplier>(this.base, dto);
  }

  update(id: string, dto: UpdateSupplierRequest): Observable<Supplier> {
    return this.http.patch<Supplier>(`${this.base}/${id}`, dto);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  getSupplierCommitments(
    variationId: number
  ): Observable<{
    commitments: {
      supplier: Supplier;
      status: 'NOT_CONTACTED' | 'CONTACTED' | 'RESPONDED';
      quantityPromised: number | null;
      updatedAt?: string | null;
    }[];
    lastUpdated: string | null;
    lastUpdatedBy: string | null;
  }> {
    return this.http.get<{
      commitments: {
        supplier: Supplier;
        status: 'NOT_CONTACTED' | 'CONTACTED' | 'RESPONDED';
        quantityPromised: number | null;
        updatedAt?: string | null;
      }[];
      lastUpdated: string | null;
      lastUpdatedBy: string | null;
    }>(`inventory/items/${variationId}/suppliers`);
  }

  saveSupplierCommitments(
    variationId: number,
    payload: {
      commitments: {
        supplier_id: string;
        status: string;
        quantity_promised: number | null;
      }[];
    }
  ): Observable<{ message: string; lastUpdated: string; lastUpdatedBy: string | null }> {
    return this.http.put<{ message: string; lastUpdated: string; lastUpdatedBy: string | null }>(
      `inventory/items/${variationId}/suppliers`,
      payload
    );
  }
}
