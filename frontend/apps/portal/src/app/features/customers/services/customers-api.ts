import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { User, Meta, UserType } from '@pentacore/models';
import { createParams } from '../../../shared/utils/create-params';

export interface CustomerListItem extends User {
  ordersCount: number;
  pendingDiscountsCount?: number;
}

@Injectable({
  providedIn: 'root',
})
export class CustomersApiService {
  private http = inject(HttpClient);
  private base = 'customers';

  getAll(params?: {
    page?: number;
    query?: string;
    type?: UserType[];
    inactivity?: 'active' | 'inactive';
    inactivityReason?: 'no_orders_ever' | 'no_order_in_last_14_days';
    hasPendingDiscounts?: boolean;
    orderStartDate?: string;
    orderEndDate?: string;
    sort?: 'createdAt' | 'lastOrderAt' | 'ordersCount' | 'pendingDiscounts';
    direction?: 'asc' | 'desc';
  }): Observable<{ customers: CustomerListItem[]; meta: Meta }> {
    const httpParams = createParams(params);
    return this.http
      .get<{ meta: Meta; data: CustomerListItem[] }>(this.base, { params: httpParams })
      .pipe(
        map(res => ({
          customers: res?.data || [],
          meta: res?.meta,
        }))
      );
  }

  get(id: string): Observable<{ data: User }> {
    return this.http.get<{ data: User }>(`${this.base}/${id}`);
  }
}
