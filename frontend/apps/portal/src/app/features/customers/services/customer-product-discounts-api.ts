import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  CustomerProductDiscount,
  CustomerProductDiscountIndexResponse,
  CustomerProductDiscountIndexRow,
  Meta,
} from '@pentacore/models';
import {
  CustomerProductDiscountCreateRequestRaw,
  CustomerProductDiscountIndexRequestRaw,
  CustomerProductDiscountUpdateRequestRaw,
} from '@pentacore/validators';
import { Observable, map } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';

@Injectable({
  providedIn: 'root',
})
export class CustomerProductDiscountsApiService {
  private http = inject(HttpClient);

  getDiscounts(
    customerId: string,
    params?: Partial<CustomerProductDiscountIndexRequestRaw>
  ): Observable<{ discounts: CustomerProductDiscountIndexRow[]; meta: Meta }> {
    const httpParams = createParams(params);
    return this.http
      .get<CustomerProductDiscountIndexResponse>(`customers/${customerId}/product-discounts`, {
        params: httpParams,
      })
      .pipe(map(res => ({ discounts: res.data, meta: res.meta })));
  }

  create(
    customerId: string,
    dto: CustomerProductDiscountCreateRequestRaw
  ): Observable<{ data: CustomerProductDiscount }> {
    return this.http.post<{ data: CustomerProductDiscount }>(
      `customers/${customerId}/product-discounts`,
      dto
    );
  }

  update(
    customerId: string,
    variationId: number,
    dto: CustomerProductDiscountUpdateRequestRaw
  ): Observable<{ data: CustomerProductDiscount }> {
    return this.http.patch<{ data: CustomerProductDiscount }>(
      `customers/${customerId}/product-discounts/${variationId}`,
      dto
    );
  }

  approve(
    customerId: string,
    variationId: number
  ): Observable<{ data: CustomerProductDiscount }> {
    return this.http.patch<{ data: CustomerProductDiscount }>(
      `customers/${customerId}/product-discounts/${variationId}/approve`,
      {}
    );
  }

  reject(
    customerId: string,
    variationId: number
  ): Observable<{ data: CustomerProductDiscount | null; deleted?: boolean }> {
    return this.http.patch<{ data: CustomerProductDiscount | null; deleted?: boolean }>(
      `customers/${customerId}/product-discounts/${variationId}/reject`,
      {}
    );
  }

  delete(customerId: string, variationId: number): Observable<void> {
    return this.http.delete<void>(
      `customers/${customerId}/product-discounts/${variationId}`
    );
  }
}
