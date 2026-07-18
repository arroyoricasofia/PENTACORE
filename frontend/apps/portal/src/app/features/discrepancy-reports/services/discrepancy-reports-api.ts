import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  CreateDiscrepancyReportRequest,
  DiscrepancyReportIndexParams,
  UpdateDiscrepancyReportRequest,
} from '@pentacore/validators';


@Injectable({
  providedIn: 'root',
})
export class DiscrepancyReportsApiService {
  private http = inject(HttpClient);
  private base = 'discrepancy-reports';

  getAll(dto: DiscrepancyReportIndexParams): Observable<> {
    return this.http.get<>(this.base, dto);
  }

  get(id: string): Observable<> {
    return this.http.get<>(`${this.base}/${id}`);
  }

  create(dto: CreateDiscrepancyReportRequest): Observable<> {
    return this.http.post<>(this.base, dto);
  }

  update(id: string, dto: UpdateDiscrepancyReportRequest): Observable<> {
    return this.http.patch<>(`${this.base}/${id}`, dto);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  approve(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  reject(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}
