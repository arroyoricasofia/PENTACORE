import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { RefundRequest, Meta } from '@pentacore/models';
import { RefundRequestIndexRequest, RefundRequestCreateRequest } from '@pentacore/validators';
import { Observable } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';

export interface PaginatedResponse<T> {
  data: T[];
  meta: Meta;
}

@Injectable({
  providedIn: 'root',
})
export class ReturnsApiService {
  private http = inject(HttpClient);
  private readonly endpoint = 'refund-requests';

  /**
   * Fetch all return (refund) requests for the current customer (paginated)
   * This is used to display the "Returns & Exchange Requests" list.
   */
  getReturns(params?: RefundRequestIndexRequest): Observable<PaginatedResponse<RefundRequest>> {
    const httpParams = createParams(params);
    return this.http.get<PaginatedResponse<RefundRequest>>(this.endpoint, { params: httpParams });
  }

  /**
   * Fetch a specific return request and its items by ID
   * Used for the return details and timeline pages.
   */
  getReturn(id: number): Observable<RefundRequest> {
    return this.http.get<RefundRequest>(`${this.endpoint}/${id}`);
  }

  /**
   * Create a new return request for an order
   * This initiates the return process, changing the order status to "FOR_RETURN".
   */
  createReturn(payload: RefundRequestCreateRequest): Observable<RefundRequest> {
    return this.http.post<RefundRequest>(this.endpoint, payload);
  }

  /**
   * Cancel a pending return request
   * Allows the customer to retract their return request before it is reviewed by the staff.
   */
  cancelReturn(id: number): Observable<void> {
    return this.http.delete<void>(`${this.endpoint}/${id}`);
  }
}
