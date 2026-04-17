import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { RefundRequest, Meta } from '@pentacore/models';
import { createParams } from '../../../shared/utils/create-params';

@Injectable({
  providedIn: 'root',
})
export class RefundsApiService {
  private http = inject(HttpClient);
  private base = 'refund-requests';

  getAll(params?: {
    page?: number;
    query?: string;
    status?: string[];
    from?: string;
    to?: string;
  }): Observable<{ refunds: RefundRequest[]; meta: Meta }> {
    const httpParams = createParams(params);
    return this.http
      .get<{ meta: Meta; data: RefundRequest[] }>(this.base, { params: httpParams })
      .pipe(
        map((res) => ({
          refunds: res?.data || [],
          meta: res?.meta,
        }))
      );
  }

  get(id: number): Observable<{ data: RefundRequest }> {
    return this.http.get<RefundRequest>(`${this.base}/${id}`).pipe(
      map((res) => ({ data: res }))
    );
  }

  approve(
    id: number,
    data: { refundMethod?: string; totalRefund?: number },
  ): Observable<{ data: RefundRequest }> {
    return this.http.patch<RefundRequest>(`${this.base}/${id}/approve`, data).pipe(
      map((res) => ({ data: res }))
    );
  }

  reject(id: number, data?: { reason?: string }): Observable<{ data: RefundRequest }> {
    return this.http.patch<RefundRequest>(`${this.base}/${id}/reject`, data ?? {}).pipe(
      map((res) => ({ data: res }))
    );
  }

  complete(id: number): Observable<{ data: RefundRequest }> {
    return this.http.patch<RefundRequest>(`${this.base}/${id}/complete`, {}).pipe(
      map((res) => ({ data: res }))
    );
  }

  confirmReturn(id: number): Observable<{ data: RefundRequest }> {
    return this.http.patch<RefundRequest>(`${this.base}/${id}/confirm-return`, {}).pipe(
      map((res) => ({ data: res }))
    );
  }

  markAsUnderReview(id: number): Observable<{ data: RefundRequest }> {
    return this.http.patch<RefundRequest>(`${this.base}/${id}/under-review`, {}).pipe(
      map((res) => ({ data: res }))
    );
  }
}
