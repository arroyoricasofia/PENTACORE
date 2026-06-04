import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';
import {
  SalesIndex,
  SalesSummary,
  SalesTimeSeries,
  ProductPerformance,
  StockoutRisk,
} from '@pentacore/models';
import { SalesIndexRequest } from '@pentacore/validators';

@Injectable({
  providedIn: 'root',
})
export class SalesApiService {
  private http = inject(HttpClient);
  private base = 'sales';

  getSales(params?: SalesIndexRequest): Observable<SalesIndex> {
    const httpParams = createParams(params);
    return this.http.get<SalesIndex>(this.base, { params: httpParams });
  }

  getSummary(params?: SalesIndexRequest): Observable<SalesSummary> {
    const httpParams = createParams(params);
    return this.http.get<SalesSummary>(`${this.base}/summary`, { params: httpParams });
  }

  getTimeSeries(params?: SalesIndexRequest): Observable<SalesTimeSeries[]> {
    const httpParams = createParams(params);
    return this.http.get<SalesTimeSeries[]>(`${this.base}/time-series`, { params: httpParams });
  }

  getPerformance(params?: SalesIndexRequest): Observable<ProductPerformance[]> {
    const httpParams = createParams(params);
    return this.http.get<ProductPerformance[]>(`${this.base}/performance`, { params: httpParams });
  }

  getStockoutRisk(): Observable<StockoutRisk[]> {
    return this.http.get<StockoutRisk[]>(`${this.base}/stockout-risk`);
  }

  getForecast(payload: {
    features: Record<string, number>[];
  }): Observable<{ predictions: number[][] }> {
    return this.http.post<{ predictions: number[][] }>(`${this.base}/forecast`, payload);
  }
}
