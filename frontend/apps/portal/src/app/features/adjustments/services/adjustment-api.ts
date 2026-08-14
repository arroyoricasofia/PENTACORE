import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  AdjustmentCreateRequest,
  AdjustmentIndexRequestRaw,
  AdjustmentUpdateInfoRequest,
} from '@pentacore/validators';
import { Adjustment, type Meta } from '@pentacore/models';
import { Observable, map } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';

interface AdjustmentsIndexResponse {
  data: Adjustment[];
  meta: Meta;
}

@Injectable({
  providedIn: 'root',
})
export class AdjustmentApiService {
  private http = inject(HttpClient);
  private base = 'adjustments';

  getAll(
    params?: AdjustmentIndexRequestRaw
  ): Observable<{ adjustments: Adjustment[]; meta: Meta }> {
    const httpParams = createParams(params);
    return this.http
      .get<AdjustmentsIndexResponse>(this.base, { params: httpParams })
      .pipe(map(res => ({ adjustments: res.data, meta: res.meta })));
  }

  get(id: string): Observable<Adjustment> {
    return this.http.get<Adjustment>(`${this.base}/${id}`);
  }

  create(dto: AdjustmentCreateRequest): Observable<Adjustment> {
    return this.http.post<Adjustment>(this.base, dto);
  }

  update(id: string, dto: AdjustmentUpdateInfoRequest): Observable<Adjustment> {
    return this.http.patch<Adjustment>(`${this.base}/${id}`, dto);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  approve(id: string): Observable<Adjustment> {
    return this.http.patch<Adjustment>(`${this.base}/${id}/approve`, {});
  }

  reject(id: string): Observable<Adjustment> {
    return this.http.patch<Adjustment>(`${this.base}/${id}/reject`, {});
  }

  uploadAttachment(file: File): Observable<{ url: string; fileId: string }> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<{ url: string; fileId: string }>(`${this.base}/upload`, formData);
  }
}
