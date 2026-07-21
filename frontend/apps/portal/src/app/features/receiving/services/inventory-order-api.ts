import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import type {
  InventoryOrderIndexRequestRaw,
  InventoryOrderItemRequest,
  UpdateInventoryOrderItemRequest,
  UpdatePurchaseOrderRequest,
  UpdateTransferOrderDetailsRequest,
  UpdateTransferOrderItemsRequest,
} from '@pentacore/validators';
import type { InventoryOrder, InventoryOrderItem, Meta } from '@pentacore/models';
import { Observable } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';

interface InventoryOrderIndexResponse {
  orders: InventoryOrder[];
  meta: Meta;
  summary: { pendingCount: number };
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

  updateItem(
    orderId: string,
    id: string,
    dto: UpdateInventoryOrderItemRequest
  ): Observable<InventoryOrderItem> {
    return this.http.patch<InventoryOrderItem>(`${this.base}/${orderId}/items/${id}`, dto);
  }

  deleteItem(orderId: string, id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${orderId}/items/${id}`);
  }

  // ─── Purchase Order Edit ───────────────────────────────────────────────────

  updatePurchaseOrder(
    inventoryOrderId: string,
    dto: UpdatePurchaseOrderRequest
  ): Observable<InventoryOrder> {
    return this.http.put<InventoryOrder>(`purchase-orders/${inventoryOrderId}`, dto);
  }

  updatePurchaseOrderItems(
    inventoryOrderId: string,
    dto: UpdateTransferOrderItemsRequest
  ): Observable<InventoryOrder> {
    return this.http.patch<InventoryOrder>(`purchase-orders/${inventoryOrderId}/items`, dto);
  }

  // ─── Transfer Order Edit ───────────────────────────────────────────────────

  updateTransferOrderDetails(
    inventoryOrderId: string,
    dto: UpdateTransferOrderDetailsRequest
  ): Observable<InventoryOrder> {
    return this.http.put<InventoryOrder>(`transfer-orders/${inventoryOrderId}`, dto);
  }

  updateTransferOrderItems(
    inventoryOrderId: string,
    dto: UpdateTransferOrderItemsRequest
  ): Observable<InventoryOrder> {
    return this.http.patch<InventoryOrder>(`transfer-orders/${inventoryOrderId}/items`, dto);
  }

  confirmReturnOrder(inventoryOrderId: string, dto: Record<string, unknown>): Observable<void> {
    return this.http.post<void>(`return-orders/${inventoryOrderId}/confirm`, dto);
  }

  finalize(id: string): Observable<void> {
    return this.http.post<void>(`receiving/${id}/finalize`, {});
  }

  uploadAttachment(file: File): Observable<{ url: string; fileId: string }> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<{ url: string; fileId: string }>(`${this.base}/upload`, formData);
  }
}
