import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import {
  CustomerOrder,
  ConversationDto,
  User,
  Meta
} from '@pentacore/models';
import {
  CustomerOrderIndexRequest,
  ConversationsIndexRequest,
  CustomerIndexRequest
} from '@pentacore/validators';
import { createParams } from '../../../shared/utils/create-params';

export interface ApiResponse<T> {
  data: T;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: Meta;
}

@Injectable({
  providedIn: 'root',
})
export class DashboardApiService {
  private http = inject(HttpClient);

  getOrders(params?: Partial<CustomerOrderIndexRequest>): Observable<PaginatedResponse<CustomerOrder>> {
    const httpParams = createParams(params);
    return this.http.get<ApiResponse<PaginatedResponse<CustomerOrder>>>('customer-orders', { params: httpParams })
      .pipe(map(res => res.data));
  }

  getCustomers(params?: Partial<CustomerIndexRequest>): Observable<PaginatedResponse<User>> {
    const httpParams = createParams(params);
    return this.http.get<ApiResponse<PaginatedResponse<User>>>('customers', { params: httpParams })
      .pipe(map(res => res.data));
  }

  getConversations(params?: Partial<ConversationsIndexRequest>): Observable<PaginatedResponse<ConversationDto>> {
    const httpParams = createParams(params);
    return this.http.get<ApiResponse<PaginatedResponse<ConversationDto>>>('conversations', { params: httpParams })
      .pipe(map(res => res.data));
  }
}
