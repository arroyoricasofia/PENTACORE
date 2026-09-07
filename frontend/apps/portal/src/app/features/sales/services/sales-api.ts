import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';
import {
  ProductPerformanceItem,
  ModelPrediction,
  GlobalReliabilityMetrics,
  HistoricalDemandPoint,
  SkuLevelMetrics,
  ProductChartData,
  ModelReliabilityAnalyticsResponse,
  PipelineRunLogQuery,
  OperationalKpiSummary,
} from '@pentacore/models';
import type { UpdateStockLevelsRequest } from '@pentacore/validators';

@Injectable({
  providedIn: 'root',
})
export class SalesApiService {
  private http = inject(HttpClient);
  private base = 'forecast';

  getPerformance(params?: { warehouseId?: string }): Observable<ProductPerformanceItem[]> {
    const httpParams = createParams(params);
    return this.http.get<ProductPerformanceItem[]>(`${this.base}/performance`, { params: httpParams });
  }

  getChartData(params: { skuId: string; storeId?: string; historicalWeeks?: number; startDate?: string; endDate?: string; interval?: 'daily' | 'weekly' | 'monthly' }): Observable<ProductChartData> {
    const httpParams = createParams(params);
    return this.http.get<ProductChartData>(`${this.base}/chart-data`, { params: httpParams });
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

  getPredictionsStatus(): Observable<GlobalReliabilityMetrics> {
    return this.http.get<GlobalReliabilityMetrics>(`${this.base}/predictions/status`);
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

  updateStockLevels(params: UpdateStockLevelsRequest): Observable<{ message: string }> {
    return this.http.put<{ message: string }>(`${this.base}/stock-levels`, params);
  }

  getModelReliabilityAnalytics(query?: PipelineRunLogQuery): Observable<ModelReliabilityAnalyticsResponse> {
    const httpParams = createParams(query);
    return this.http.get<ModelReliabilityAnalyticsResponse>(`${this.base}/model-analytics`, {
      params: httpParams,
    });
  }

  getOperationalKpis(params?: { warehouseId?: string }): Observable<OperationalKpiSummary> {
    const httpParams = createParams(params);
    return this.http.get<OperationalKpiSummary>(`${this.base}/operational-kpis`, { params: httpParams });
  }

  downloadPreprocessedDataset(runId?: number): Observable<Blob> {
    const httpParams = createParams(runId !== undefined ? { runId } : undefined);
    return this.http.get(`${this.base}/dataset/download`, {
      params: httpParams,
      responseType: 'blob',
    });
  }

  downloadQuarterlyReport(params: {
    warehouseId: string;
    quarter?: number;
    year?: number;
  }): Observable<Blob> {
    const httpParams = createParams(params);
    return this.http.get(`${this.base}/reports/quarterly-sales`, {
      params: httpParams,
      responseType: 'blob',
    });
  }
}

