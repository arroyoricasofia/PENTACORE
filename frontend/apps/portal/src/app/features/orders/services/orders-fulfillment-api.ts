import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { forkJoin, map, Observable, of, switchMap } from 'rxjs';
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
    return this.warehouseApi.getAll({ status: ['active'] }).pipe(
      switchMap((warehouses: Warehouse[]): Observable<WarehouseWithStock[]> => {
        if (!warehouses.length) return of<WarehouseWithStock[]>([]);
        
        const requests = warehouses.map(w => 
          this.http.get<{ data: WarehouseStock[] }>(`warehouse/${w.id}/inventory`).pipe(
            map(res => ({
              ...w,
              address: w.address as PortalAddress | null,
              stockItems: res.data.filter(stock => variationIds.includes(stock.variationId))
            } as WarehouseWithStock))
          )
        );
        
        return forkJoin(requests);
      })
    );
  }

  /**
   * Fetches delivery addresses for the currently logged-in customer.
   */
  getDeliveryAddresses(): Observable<PortalAddress[]> {
    const user = this.auth.currentUser();
    if (!user) return of([]);
    
    return this.http.get<{ data: PortalAddress[] }>(`customers/${user.id}/addresses`).pipe(
      map(res => res.data)
    );
  }
}
