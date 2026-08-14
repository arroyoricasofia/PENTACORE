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

  getReturns(params?: RefundRequestIndexRequest): Observable<PaginatedResponse<RefundRequest>> {
    const httpParams = createParams(params);
    return this.http.get<PaginatedResponse<RefundRequest>>(this.endpoint, { params: httpParams });
  }

  getReturn(id: number): Observable<RefundRequest> {
    return this.http.get<RefundRequest>(`${this.endpoint}/${id}`);
  }

  createReturn(payload: RefundRequestCreateRequest): Observable<RefundRequest> {
    return this.http.post<RefundRequest>(this.endpoint, payload);
  }

  uploadImage(file: File): Observable<{ url: string; fileId: string; isVideo: boolean }> {
    const formData = new FormData();
    formData.append('image', file);
    return this.http.post<{ url: string; fileId: string; isVideo: boolean }>(`${this.endpoint}/upload`, formData);
  }

  cancelReturn(id: number): Observable<void> {
    return this.http.delete<void>(`${this.endpoint}/${id}`);
  }
}
