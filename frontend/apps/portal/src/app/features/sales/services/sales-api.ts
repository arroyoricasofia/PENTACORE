import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';
import { SalesIndex, SalesSummary, SalesTimeSeries, ProductPerformance, StockoutRisk } from '@pentacore/models';

@Injectable({
  providedIn: 'root',
})
export class SalesApiService {
  private http = inject(HttpClient);
  private base = 'sales';

  getSales(params?: any): Observable<SalesIndex> {
    const httpParams = createParams(params);
    return this.http.get<SalesIndex>(this.base, { params: httpParams });
  }

  getSummary(params?: any): Observable<SalesSummary> {
    const httpParams = createParams(params);
    return this.http.get<SalesSummary>(`${this.base}/summary`, { params: httpParams });
  }

  getTimeSeries(params?: any): Observable<SalesTimeSeries[]> {
    const httpParams = createParams(params);
    return this.http.get<SalesTimeSeries[]>(`${this.base}/time-series`, { params: httpParams });
  }

  getPerformance(params?: any): Observable<ProductPerformance[]> {
    const httpParams = createParams(params);
    return this.http.get<ProductPerformance[]>(`${this.base}/performance`, { params: httpParams });
  }

  getStockoutRisk(): Observable<StockoutRisk[]> {
    return this.http.get<StockoutRisk[]>(`${this.base}/stockout-risk`);
  }
}
