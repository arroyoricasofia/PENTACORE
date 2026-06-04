import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { CustomerOrder, ConversationDto, User, Meta } from '@pentacore/models';
import {
  CustomerOrderIndexRequest,
  ConversationsIndexRequest,
  CustomerIndexRequest,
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

  getOrders(
    params?: Partial<CustomerOrderIndexRequest>
  ): Observable<PaginatedResponse<CustomerOrder>> {
    const httpParams = createParams(params);
    return this.http.get<PaginatedResponse<CustomerOrder>>('customer-orders', {
      params: httpParams,
    });
  }

  getCustomers(params?: Partial<CustomerIndexRequest>): Observable<PaginatedResponse<User>> {
    const httpParams = createParams(params);
    return this.http.get<PaginatedResponse<User>>('customers', { params: httpParams });
  }

  getConversations(
    params?: Partial<ConversationsIndexRequest>
  ): Observable<PaginatedResponse<ConversationDto>> {
    const httpParams = createParams(params);
    return this.http.get<PaginatedResponse<ConversationDto>>('conversations', {
      params: httpParams,
    });
  }
}
