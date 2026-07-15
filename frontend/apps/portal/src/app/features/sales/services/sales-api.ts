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
  ModelPrediction,
  PipelineRunStatus,
  HistoricalDemandPoint,
  ForecastVarianceResponse,
  SkuLevelMetrics,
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

  getPredictions(params?: {
    skuId?: string;
    storeId?: string;
    from?: string;
    to?: string;
  }): Observable<ModelPrediction[]> {
    const httpParams = createParams(params);
    return this.http.get<ModelPrediction[]>(`${this.base}/predictions`, { params: httpParams });
  }

  getPredictionsStatus(): Observable<PipelineRunStatus> {
    return this.http.get<PipelineRunStatus>(`${this.base}/predictions/status`);
  }

  getHistoricalDemand(skuId: string, storeId?: string): Observable<HistoricalDemandPoint[]> {
    const httpParams = createParams({ skuId, storeId });
    return this.http.get<HistoricalDemandPoint[]>(`${this.base}/historical-demand`, {
      params: httpParams,
    });
  }

  getSkuMetrics(skuId: string, storeId?: string): Observable<SkuLevelMetrics> {
    const httpParams = createParams({ skuId, storeId });
    return this.http.get<SkuLevelMetrics>(`${this.base}/sku-metrics`, {
      params: httpParams,
    });
  }

  getForecastVariance(params?: { warehouseId?: string }): Observable<ForecastVarianceResponse> {
    const httpParams = createParams(params);
    return this.http.get<ForecastVarianceResponse>(`${this.base}/forecast-variance`, {
      params: httpParams,
    });
  }
}
