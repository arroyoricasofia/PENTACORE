import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { CustomerOrder, CustomerOrderStatus, Meta } from '@pentacore/models';
import { Observable } from 'rxjs';
import { CustomerOrderIndexRequestRaw } from '@pentacore/validators';
export type { CustomerOrderIndexRequestRaw };
import { createParams } from '../../../shared/utils/create-params';

interface CustomerOrdersIndexResponse {
  data: CustomerOrder[];
  meta: Meta;
}

@Injectable({
  providedIn: 'root',
})
export class OrdersApiService {
  private http = inject(HttpClient);
  private readonly endpoint = 'customer-orders';

  getOrders(params?: CustomerOrderIndexRequestRaw): Observable<CustomerOrdersIndexResponse> {
    const httpParams = createParams(params);
    return this.http.get<CustomerOrdersIndexResponse>(this.endpoint, { params: httpParams });
  }

  getOrder(id: string): Observable<CustomerOrder> {
    return this.http.get<CustomerOrder>(`${this.endpoint}/${id}`);
  }

  updateOrderStatus(id: string, status: CustomerOrderStatus): Observable<CustomerOrder> {
    return this.http.patch<CustomerOrder>(`${this.endpoint}/${id}`, { status });
  }

  cancelOrderRequest(id: string): Observable<CustomerOrder> {
    return this.http.patch<CustomerOrder>(`${this.endpoint}/${id}/cancel-request`, {});
  }

  submitPaymentProof(id: string, proofImage: File): Observable<{ data: CustomerOrder; message: string }> {
    const formData = new FormData();
    formData.append('proofImage', proofImage);
    return this.http.post<{ data: CustomerOrder; message: string }>(
      `${this.endpoint}/${id}/submit-payment-proof`,
      formData
    );
  }
}
