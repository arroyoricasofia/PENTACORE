import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { RefundRequest, Meta, SupplyType } from '@pentacore/models';
import { createParams } from '../../../shared/utils/create-params';

export interface ConfirmReturnItem {
  orderItemId: number;
  condition: SupplyType;
}

export interface ConfirmReturnPayload {
  warehouseId?: string;
  items: ConfirmReturnItem[];
}

export interface ConfirmPayoutPayload {
  payoutMethod: 'wallet' | 'xendit' | 'manual';
  payoutNote?: string;
}

export interface UploadImageResponse {
  url: string;
  fileId: string;
  isVideo: boolean;
}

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
    type?: string;
    from?: string;
    to?: string;
  }): Observable<{ refunds: RefundRequest[]; meta: Meta }> {
    const httpParams = createParams(params);
    return this.http
      .get<{ meta: Meta; data: RefundRequest[] }>(this.base, { params: httpParams })
      .pipe(
        map(res => ({
          refunds: res?.data || [],
          meta: res?.meta,
        }))
      );
  }

  get(id: number): Observable<{ data: RefundRequest }> {
    return this.http.get<RefundRequest>(`${this.base}/${id}`).pipe(map(res => ({ data: res })));
  }

  create(payload: unknown): Observable<{ data: RefundRequest }> {
    return this.http.post<RefundRequest>(this.base, payload).pipe(map(res => ({ data: res })));
  }

  uploadImage(file: File): Observable<UploadImageResponse> {
    const formData = new FormData();
    formData.append('image', file);
    return this.http
      .post<UploadImageResponse | { data: UploadImageResponse }>(`${this.base}/upload`, formData)
      .pipe(map(res => ('data' in res ? res.data : res)));
  }

  approve(
    id: number,
    data: { refundMethod?: string; totalRefund?: number }
  ): Observable<{ data: RefundRequest }> {
    return this.http
      .patch<RefundRequest>(`${this.base}/${id}/approve`, data)
      .pipe(map(res => ({ data: res })));
  }

  reject(id: number, data?: { reason?: string }): Observable<{ data: RefundRequest }> {
    return this.http
      .patch<RefundRequest>(`${this.base}/${id}/reject`, data ?? {})
      .pipe(map(res => ({ data: res })));
  }

  confirmReturn(id: number, payload: ConfirmReturnPayload): Observable<{ data: RefundRequest }> {
    return this.http
      .patch<RefundRequest>(`${this.base}/${id}/confirm-return`, payload)
      .pipe(map(res => ({ data: res })));
  }

  confirmPayout(id: number, payload: ConfirmPayoutPayload): Observable<{ data: RefundRequest }> {
    return this.http
      .patch<RefundRequest>(`${this.base}/${id}/confirm-payout`, payload)
      .pipe(map(res => ({ data: res })));
  }

  markAsUnderReview(id: number): Observable<{ data: RefundRequest }> {
    return this.http
      .patch<RefundRequest>(`${this.base}/${id}/under-review`, {})
      .pipe(map(res => ({ data: res })));
  }
}
