import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { forkJoin, map, Observable, of } from 'rxjs';
import { Warehouse, Address, WarehouseStock } from '@pentacore/models';
import { AuthService } from '../../../core/services/auth-service';
import { WarehouseApiService } from '../../warehouses/services/warehouse-api';

export interface PortalAddress extends Address {
  addressLine: string;
}

export interface WarehouseWithStock extends Omit<Warehouse, 'address'> {
  address: PortalAddress | null;
  stockItems: WarehouseStock[];
}

@Injectable({
  providedIn: 'root',
})
export class OrdersFulfillmentApiService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private warehouseApi = inject(WarehouseApiService);

  /**
   * Fetches all warehouses and their stock for the given variations.
   */
  getWarehousesWithStock(variationIds: number[]): Observable<WarehouseWithStock[]> {
    return forkJoin({
      warehouses: this.warehouseApi.getForFulfillment(),
      stocksData:
        variationIds.length > 0
          ? this.http
              .get<unknown>(`variations/stock?ids=${variationIds.join(',')}&include_inactive=true`)
              .pipe(
                map(
                  res =>
                    ((res as { data?: unknown }).data ?? res) as {
                      id: number;
                      stocks?: (WarehouseStock & { warehouse?: { id: string } })[];
                    }[]
                )
              )
          : of([]),
    }).pipe(
      map(({ warehouses, stocksData }) => {
        const stockMap = new Map<string, WarehouseStock[]>();

        for (const variation of stocksData || []) {
          for (const stock of variation.stocks || []) {
            // stock.warehouse is null for inactive warehouses (filtered by the preload).
            // Skip those records — their warehouseId FK may be stale.
            if (!stock.warehouse) continue;

            // Use the live JOIN result as the key, not the raw FK column.
            // stock.warehouse.id === w.id from for-fulfillment (both from warehouses.id).
            const warehouseId = stock.warehouse.id;
            if (!stockMap.has(warehouseId)) {
              stockMap.set(warehouseId, []);
            }
            stockMap.get(warehouseId)!.push({
              ...stock,
              variationId: variation.id,
            });
          }
        }

        return (warehouses || []).map(
          w =>
            ({
              ...w,
              address: w.address as PortalAddress | null,
              stockItems: stockMap.get(w.id) || [],
            }) as WarehouseWithStock
        );
      })
    );
  }

  getDeliveryAddresses(customerId: string): Observable<PortalAddress[]> {
    if (!customerId) return of([]);

    return this.http
      .get<{ data: PortalAddress[] }>(`customers/${customerId}/addresses`)
      .pipe(map(res => res.data));
  }
}
