import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  InventoryOrderIndexRequestRaw,
  InventoryOrderItemRequest,
  UpdateInventoryOrderItemRequest,
} from '@pentacore/validators';
import { InventoryOrder, InventoryOrderItem, Meta } from '@pentacore/models';
import { Observable } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';

interface InventoryOrderIndexResponse {
  data: InventoryOrder[];
  meta: Meta;
}

@Injectable({
  providedIn: 'root',
})
export class InventoryOrderApiService {
  private http = inject(HttpClient);
  private base = 'inventory-orders';

  // ─── Inventory Orders ─────────────────────────────────────────────────────

  getAll(params?: InventoryOrderIndexRequestRaw): Observable<InventoryOrderIndexResponse> {
    const httpParams = createParams(params);
    return this.http.get<InventoryOrderIndexResponse>(this.base, { params: httpParams });
  }

  get(id: string): Observable<InventoryOrder> {
    return this.http.get<InventoryOrder>(`${this.base}/${id}`);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  // ─── Inventory Order Items ─────────────────────────────────────────────────

  addItem(orderId: string, dto: InventoryOrderItemRequest): Observable<InventoryOrderItem> {
    return this.http.post<InventoryOrderItem>(`${this.base}/${orderId}/items`, dto);
  }

  updateItem(orderId: string, id: string, dto: UpdateInventoryOrderItemRequest): Observable<InventoryOrderItem> {
    return this.http.patch<InventoryOrderItem>(`${this.base}/${orderId}/items/${id}`, dto);
  }

  deleteItem(orderId: string, id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${orderId}/items/${id}`);
  }
}