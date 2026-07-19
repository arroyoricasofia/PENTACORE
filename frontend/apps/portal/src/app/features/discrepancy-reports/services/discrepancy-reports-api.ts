import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import {
  CreateDiscrepancyReportRequest,
  DiscrepancyReportIndexParams,
  UpdateDiscrepancyReportRequest,
} from '@pentacore/validators';
import { DiscrepancyReport, type Meta } from '@pentacore/models';
import { createParams } from '../../../shared/utils/create-params';

interface DiscrepancyReportsIndexResponse {
  data: DiscrepancyReport[];
  meta: Meta;
}

@Injectable({
  providedIn: 'root',
})
export class DiscrepancyReportsApiService {
  private http = inject(HttpClient);
  private base = 'discrepancy-reports';

  getAll(
    params?: DiscrepancyReportIndexParams
  ): Observable<{ discrepancyReports: DiscrepancyReport[]; meta: Meta }> {
    const httpParams = createParams(params);
    return this.http
      .get<DiscrepancyReportsIndexResponse>(this.base, { params: httpParams })
      .pipe(map(res => ({ discrepancyReports: res.data, meta: res.meta })));
  }

  get(id: string): Observable<DiscrepancyReport> {
    return this.http.get<DiscrepancyReport>(`${this.base}/${id}`);
  }

  create(dto: CreateDiscrepancyReportRequest): Observable<DiscrepancyReport> {
    return this.http.post<DiscrepancyReport>(this.base, dto);
  }

  update(id: string, dto: UpdateDiscrepancyReportRequest): Observable<DiscrepancyReport> {
    return this.http.patch<DiscrepancyReport>(`${this.base}/${id}`, dto);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  approve(id: string, remarks?: string): Observable<DiscrepancyReport> {
    return this.http.patch<DiscrepancyReport>(`${this.base}/${id}/approve`, { remarks });
  }

  reject(id: string, remarks?: string): Observable<DiscrepancyReport> {
    return this.http.patch<DiscrepancyReport>(`${this.base}/${id}/reject`, { remarks });
  }

  uploadAttachment(file: File): Observable<{ url: string; fileId: string }> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<{ url: string; fileId: string }>(`${this.base}/upload`, formData);
  }
}
