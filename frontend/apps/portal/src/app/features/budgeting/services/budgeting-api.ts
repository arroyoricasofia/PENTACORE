import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BudgetingIndexRequestRaw, BudgetingRequest } from '@pentacore/validators';
import { Budgeting, Meta } from '@pentacore/models';
import { Observable } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';

export interface BudgetingSummary {
  salesRevenue: number;
  otherIncome: number;
  totalRevenue: number;
  totalExpenses: number;
  netIncome: number;
}

export interface BudgetingIndexResponse {
  data: Budgeting[];
  meta: Meta;
}

@Injectable({
  providedIn: 'root',
})
export class BudgetingApiService {
  private http = inject(HttpClient);
  private base = 'budgeting';

  getAll(params?: BudgetingIndexRequestRaw): Observable<BudgetingIndexResponse> {
    const httpParams = createParams(params);
    return this.http.get<BudgetingIndexResponse>(this.base, { params: httpParams });
  }

  getSummary(dateRange?: { fromDate?: string; toDate?: string }): Observable<BudgetingSummary> {
    const httpParams = createParams(dateRange);
    return this.http.get<BudgetingSummary>(`${this.base}/summary`, { params: httpParams });
  }

  get(id: number): Observable<Budgeting> {
    return this.http.get<Budgeting>(`${this.base}/${id}`);
  }

  create(dto: BudgetingRequest): Observable<Budgeting> {
    return this.http.post<Budgeting>(this.base, dto);
  }

  update(id: number, dto: BudgetingRequest): Observable<Budgeting> {
    return this.http.patch<Budgeting>(`${this.base}/${id}`, dto);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}
