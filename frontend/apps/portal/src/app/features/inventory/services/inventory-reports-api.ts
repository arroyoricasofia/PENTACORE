import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  type InventoryReportParamsRaw,
  type InventoryReportParams,
  type StockMovementReportParamsRaw,
  type StockMovementReportParams,
} from '@pentacore/validators';
import {
  type InventoryReportSummaryResponse,
  type InventoryLedgerResponse,
  type StockMovementReportSummaryResponse,
  type StockMovementLedgerResponse,
} from '@pentacore/models';
import { createParams } from '../../../shared/utils/create-params';

@Injectable({
  providedIn: 'root',
})
export class InventoryReportsApiService {
  private http = inject(HttpClient);
  private base = 'inventory/reports';

  getSummary(
    params?: Partial<InventoryReportParamsRaw> | Partial<InventoryReportParams>
  ): Observable<InventoryReportSummaryResponse> {
    const httpParams = createParams(params);
    return this.http.get<InventoryReportSummaryResponse>(`${this.base}/summary`, {
      params: httpParams,
    });
  }

  getLedger(
    params?: Partial<InventoryReportParamsRaw> | Partial<InventoryReportParams>
  ): Observable<InventoryLedgerResponse> {
    const httpParams = createParams(params);
    return this.http.get<InventoryLedgerResponse>(`${this.base}/ledger`, {
      params: httpParams,
    });
  }

  downloadPdf(
    params?: Partial<InventoryReportParamsRaw> | Partial<InventoryReportParams>
  ): Observable<Blob> {
    const httpParams = createParams(params);
    return this.http.get(`${this.base}/pdf`, {
      params: httpParams,
      responseType: 'blob',
    });
  }

  exportCsv(
    params?: Partial<InventoryReportParamsRaw> | Partial<InventoryReportParams>
  ): Observable<Blob> {
    const httpParams = createParams(params);
    return this.http.get(`${this.base}/export`, {
      params: httpParams,
      responseType: 'blob',
    });
  }

  getMovementSummary(
    params?: Partial<StockMovementReportParamsRaw> | Partial<StockMovementReportParams>
  ): Observable<StockMovementReportSummaryResponse> {
    const httpParams = createParams(params);
    return this.http.get<StockMovementReportSummaryResponse>(`${this.base}/movements/summary`, {
      params: httpParams,
    });
  }

  getMovementLedger(
    params?: Partial<StockMovementReportParamsRaw> | Partial<StockMovementReportParams>
  ): Observable<StockMovementLedgerResponse> {
    const httpParams = createParams(params);
    return this.http.get<StockMovementLedgerResponse>(`${this.base}/movements/ledger`, {
      params: httpParams,
    });
  }

  downloadMovementPdf(
    params?: Partial<StockMovementReportParamsRaw> | Partial<StockMovementReportParams>
  ): Observable<Blob> {
    const httpParams = createParams(params);
    return this.http.get(`${this.base}/movements/pdf`, {
      params: httpParams,
      responseType: 'blob',
    });
  }

  exportMovementCsv(
    params?: Partial<StockMovementReportParamsRaw> | Partial<StockMovementReportParams>
  ): Observable<Blob> {
    const httpParams = createParams(params);
    return this.http.get(`${this.base}/movements/export`, {
      params: httpParams,
      responseType: 'blob',
    });
  }
}
