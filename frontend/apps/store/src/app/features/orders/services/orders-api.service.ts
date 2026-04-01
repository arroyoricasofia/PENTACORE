import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { CustomerOrder, CustomerOrderStatus } from '@pentacore/models';
import { Observable } from 'rxjs';
import { CustomerOrderIndexRequestRaw } from '@pentacore/validators';
import { createParams } from '../../../shared/utils/create-params';

@Injectable({
  providedIn: 'root',
})
export class OrdersApiService {
  private http = inject(HttpClient);
  private readonly endpoint = 'customer-orders';

  /**
   * Fetch all orders for the current customer
   */
  getOrders(params?: CustomerOrderIndexRequestRaw): Observable<CustomerOrder[]> {
    const httpParams = createParams(params);
    return this.http.get<CustomerOrder[]>(this.endpoint, { params: httpParams });
  }

  /**
   * Fetch a specific customer order and its items by ID
   * @param id The UUID of the order
   */
  getOrder(id: string): Observable<CustomerOrder> {
    return this.http.get<CustomerOrder>(`${this.endpoint}/${id}`);
  }

  /**
   * Update the status of an order (e.g., confirm receipt)
   */
  updateOrderStatus(id: string, status: CustomerOrderStatus): Observable<CustomerOrder> {
    return this.http.patch<CustomerOrder>(`${this.endpoint}/${id}`, { status });
  }
}
