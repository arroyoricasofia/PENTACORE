import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  InventoryIndexRequestRaw,
  InventoryUpdateThresholdRequest,
  StockMovementIndexRequestRaw,
} from '@pentacore/validators';
import { Inventory, Meta, StockMovement } from '@pentacore/models';
import { map, Observable } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';

export interface CategorySummaryItem {
  categoryId: number | null;
  categoryName: string;
  skuCount: number;
  totalGood: number;
  totalDamaged: number;
  totalSemiDamaged: number;
  totalUnits: number;
  inStock: number;
  lowStock: number;
  critical: number;
  outOfStock: number;
  backorder: number;
  slowMoving: number;
  inactive: number;
}

interface inventorySummary {
  inStock: number;
  inactive: number;
  critical: number;
  lowStock: number;
  outOfStock: number;
  backorder: number;
  needsFulfillment?: number;
  slowMoving: number;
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
  message: string;
  isActive: boolean;
}

interface updateThresholdResponse {
  message: string;
  criticalLevel: number;
  lowStockLevel: number;
  bufferStock: number;
}

@Injectable({
  providedIn: 'root',
})
export class InventoryApiService {
  private http = inject(HttpClient);
  private warehouseBase = 'warehouse';
  private inventoryBase = 'inventory';

  private url(warehouseId?: string | null, id?: number): string {
    const base =
      warehouseId && warehouseId !== 'all'
        ? `${this.warehouseBase}/${warehouseId}/inventory`
        : this.inventoryBase;
    return id !== undefined ? `${base}/${id}` : base;
  }

  getAll(
    warehouseId?: string | null,
    params?: InventoryIndexRequestRaw
  ): Observable<InventoryIndexResponse> {
    const httpParams = createParams(params);
    return this.http.get<InventoryIndexResponse>(this.url(warehouseId), { params: httpParams });
  }

  get(warehouseId: string | null, id: number, supplierId?: string | null): Observable<Inventory> {
    const params = supplierId ? { supplierId } : undefined;
    return this.http
      .get<Inventory | Inventory[]>(this.url(warehouseId, id), { params })
      .pipe(map(response => this.normalizeInventoryResponse(response, warehouseId, id)));
  }

  private normalizeInventoryResponse(
    response: Inventory | Inventory[],
    warehouseId: string | null,
    variationId: number
  ): Inventory {
    const inventory = Array.isArray(response) ? response[0] : response;

    if (!inventory) {
      throw new Error(
        `Inventory not found for warehouse '${warehouseId}' and variation '${variationId}'.`
      );
    }

    return inventory;
  }

  getStockMovements(params?: StockMovementIndexRequestRaw): Observable<StockMovementIndexResponse> {
    const httpParams = createParams(params);
    return this.http.get<StockMovementIndexResponse>(`inventory/stock-movement`, {
      params: httpParams,
    });
  }

  updateThreshold(
    warehouseId: string,
    variationId: number,
    dto: InventoryUpdateThresholdRequest
  ): Observable<updateThresholdResponse> {
    return this.http.patch<updateThresholdResponse>(
      `${this.url(warehouseId, variationId)}/update-threshold`,
      dto
    );
  }

  toggleAvailability(
    warehouseId: string,
    variationId: number
  ): Observable<toggleAvailabilityResponse> {
    return this.http.patch<toggleAvailabilityResponse>(
      `${this.url(warehouseId, variationId)}/toggle-availability`,
      null
    );
  }

  getSnapshotDates(
    warehouseId?: string | null
  ): Observable<{ dates: string[]; minDate: string | null; maxDate: string | null }> {
    const url =
      warehouseId && warehouseId !== 'all'
        ? `${this.warehouseBase}/${warehouseId}/inventory/snapshot-dates`
        : `${this.inventoryBase}/snapshot-dates`;
    return this.http
      .get<{ dates?: string[]; minDate?: string | null; maxDate?: string | null; data?: { dates: string[]; minDate: string | null; maxDate: string | null } }>(url)
      .pipe(
        map(res => (res?.dates ? { dates: res.dates, minDate: res.minDate ?? null, maxDate: res.maxDate ?? null } : res?.data ?? { dates: [], minDate: null, maxDate: null }))
      );
  }

  getCategorySummary(
    warehouseId?: string | null,
    params?: Partial<InventoryIndexRequestRaw>
  ): Observable<CategorySummaryItem[]> {
    const url =
      warehouseId && warehouseId !== 'all'
        ? `${this.warehouseBase}/${warehouseId}/inventory/category-summary`
        : `${this.inventoryBase}/category-summary`;
    const httpParams = createParams(params);
    return this.http
      .get<CategorySummaryItem[] | { data: CategorySummaryItem[] }>(url, { params: httpParams })
      .pipe(map(res => (Array.isArray(res) ? res : res?.data ?? [])));
  }
}


