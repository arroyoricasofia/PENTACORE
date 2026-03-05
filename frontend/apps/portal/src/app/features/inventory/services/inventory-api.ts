import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { InventoryIndexRequest } from '@pentacore/validators';
import { Inventory } from '@pentacore/models';
import { Observable } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';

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

  getAll(warehouseId: string, params?: InventoryIndexRequest): Observable<Inventory[]> {
    const httpParams = createParams(params);
    return this.http.get<Inventory[]>(this.url(warehouseId), { params: httpParams });
  }

  get(warehouseId: string, id: number): Observable<Inventory> {
    return this.http.get<Inventory>(this.url(warehouseId, id));
  }
}
