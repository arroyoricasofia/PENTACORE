import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  InventoryIndexRequestRaw,
  InventoryUpdateThresholdRequest,
  StockMovementIndexRequestRaw
} from '@pentacore/validators';
import {Inventory, Meta, StockMovement} from '@pentacore/models';
import { Observable } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';


interface inventorySummary {
  active: number;
  inactive: number;
  critical: number;
  lowStock: number;
  outOfStock: number;
}

interface InventoryIndexResponse {
  data: Inventory[];
  meta: Meta;
  summary: inventorySummary;
}

interface StockMovementIndexResponse {
  data: StockMovement[];
  meta: Meta;
}

interface toggleAvailabilityResponse {
  message: string
  isActive: boolean
}

interface updateThresholdResponse {
  message: string,
  criticalLevel: number,
  lowStockLevel: number
}

@Injectable({
  providedIn: 'root',
})
export class InventoryApiService {
  private http = inject(HttpClient);
  private base = 'warehouse';

  private url(warehouseId: string, id?: number): string {
    const base = `${this.base}/${warehouseId}/inventory`;
    return id !== undefined ? `${base}/${id}` : base;
  }

  getAll(warehouseId: string, params?: InventoryIndexRequestRaw): Observable<InventoryIndexResponse> {
    const httpParams = createParams(params);
    return this.http.get<InventoryIndexResponse>(this.url(warehouseId), { params: httpParams });
  }

  get(warehouseId: string, id: number): Observable<Inventory> {
    return this.http.get<Inventory>(this.url(warehouseId, id));
  }

  getStockMovements(warehouseId: string, params?: StockMovementIndexRequestRaw): Observable<StockMovementIndexResponse> {
    const httpParams = createParams(params);
    return this.http.get<StockMovementIndexResponse>(`${this.base}/${warehouseId}/stock-movement`, { params: httpParams });
  }

  updateThreshold(warehouseId: string, variationId: number, dto: InventoryUpdateThresholdRequest): Observable<updateThresholdResponse> {
    return this.http.patch<updateThresholdResponse>(`${this.url(warehouseId, variationId)}/update-threshold`, dto);
  }

  toggleAvailability(warehouseId: string, variationId: number): Observable<toggleAvailabilityResponse> {
    return this.http.patch<toggleAvailabilityResponse>(`${this.url(warehouseId, variationId)}/toggle-availability`, null);
  }
}
