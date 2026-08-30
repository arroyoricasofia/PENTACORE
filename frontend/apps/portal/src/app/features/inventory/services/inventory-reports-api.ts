import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  type InventoryReportParamsRaw,
  type InventoryReportParams,
} from '@pentacore/validators';
import {
  type InventoryReportSummaryResponse,
  type InventoryLedgerResponse,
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
}
