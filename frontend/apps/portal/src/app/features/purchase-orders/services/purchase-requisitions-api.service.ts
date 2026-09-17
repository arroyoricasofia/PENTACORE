import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import type { PurchaseRequisition, Meta } from '@pentacore/models';
import type {
  PurchaseRequisitionIndexRequest,
  PurchaseRequisitionCreateRequest,
  PurchaseRequisitionUpdateRequest,
} from '@pentacore/validators';
import { createParams } from '../../../shared/utils/create-params';

export interface PurchaseRequisitionIndexResponse {
  data: PurchaseRequisition[];
  meta: Meta;
  pendingCount: number;
}

@Injectable({
  providedIn: 'root',
})
export class PurchaseRequisitionsApiService {
  private http = inject(HttpClient);
  private endpoint = 'purchase-requisitions';

  getRequisitions(
    params?: Partial<PurchaseRequisitionIndexRequest>
  ): Observable<PurchaseRequisitionIndexResponse> {
    const httpParams = createParams(params);
    return this.http.get<PurchaseRequisitionIndexResponse>(this.endpoint, {
      params: httpParams,
    });
  }

  getRequisition(id: string): Observable<PurchaseRequisition> {
    return this.http.get<PurchaseRequisition>(`${this.endpoint}/${id}`);
  }

  createRequisition(data: PurchaseRequisitionCreateRequest): Observable<PurchaseRequisition> {
    return this.http.post<PurchaseRequisition>(this.endpoint, data);
  }

  updateRequisition(
    id: string,
    data: PurchaseRequisitionUpdateRequest
  ): Observable<PurchaseRequisition> {
    return this.http.patch<PurchaseRequisition>(`${this.endpoint}/${id}`, data);
  }

  cancelRequisition(id: string): Observable<void> {
    return this.http.delete<void>(`${this.endpoint}/${id}`);
  }

  downloadRequisition(id: string, type?: 'requisition' | 'receipt'): Observable<Blob> {
    const params = type ? `?type=${type}` : '';
    return this.http.get(`${this.endpoint}/${id}/download${params}`, {
      responseType: 'blob',
    });
  }
}
