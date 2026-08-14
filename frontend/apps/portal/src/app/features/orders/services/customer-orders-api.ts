import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { CustomerOrder, Meta } from '@pentacore/models';
import { CustomerOrderIndexRequestRaw, CustomerOrderUpdateRequest } from '@pentacore/validators';
import { createParams } from '../../../shared/utils/create-params';

export interface CategoryItemSummary {
  categoryId: number | null;
  categoryName: string;
  totalQuantitySold: number;
  totalRevenue: number;
}

export interface CustomerOrderListResponse {
  data: CustomerOrder[];
  meta: Meta;
  itemSummary?: CategoryItemSummary[];
}

@Injectable({
  providedIn: 'root',
})
export class CustomerOrdersApiService {
  private http = inject(HttpClient);
  private base = 'customer-orders';

  getAll(params?: CustomerOrderIndexRequestRaw): Observable<CustomerOrderListResponse> {
    const httpParams = createParams(params);
    return this.http.get<CustomerOrderListResponse>(this.base, { params: httpParams });
  }

  get(id: string): Observable<{ data: CustomerOrder }> {
    return this.http.get<{ data: CustomerOrder }>(`${this.base}/${id}`);
  }

  update(id: string, dto: CustomerOrderUpdateRequest): Observable<{ data: CustomerOrder }> {
    return this.http.patch<{ data: CustomerOrder }>(`${this.base}/${id}`, dto);
  }

  cancelRequest(id: string): Observable<{ data: CustomerOrder; message: string }> {
    return this.http.patch<{ data: CustomerOrder; message: string }>(
      `${this.base}/${id}/cancel-request`,
      {}
    );
  }

  approveCancelRequest(id: string): Observable<{ data: CustomerOrder; message: string }> {
    return this.http.patch<{ data: CustomerOrder; message: string }>(
      `${this.base}/${id}/approve-cancel-request`,
      {}
    );
  }

  confirmCancelRequest(id: string): Observable<{ data: CustomerOrder; message: string }> {
    return this.http.patch<{ data: CustomerOrder; message: string }>(
      `${this.base}/${id}/confirm-cancel-request`,
      {}
    );
  }
}
