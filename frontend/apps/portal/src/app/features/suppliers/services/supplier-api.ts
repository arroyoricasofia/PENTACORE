import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  CreateSupplierRequestRaw,
  SupplierStocksIndexRequestRaw,
  SuppliersIndexRequestRaw,
  UpdateSupplierRequest,
  UpdateSupplierStocksRequestRaw,
  UpdateSupplierStocksRequestSchemaRaw,
} from '@pentacore/validators';
import {
  Supplier,
  SupplierStockIndexResponse,
  SupplierStockIndexRow,
  SupplierStocksDetailsResponse,
  Meta,
  PurchaseOrderType,
  UndeliveredPurchaseOrderItem,
  UndeliveredPurchaseOrderItemsResponse,
} from '@pentacore/models';
import { Observable, map } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';

interface SupplierPageResponse {
  meta: Meta;
  data: Supplier[];
}

@Injectable({
  providedIn: 'root',
})
export class SupplierApiService {
  private http = inject(HttpClient);
  private base = 'suppliers';

  getAll(params?: SuppliersIndexRequestRaw): Observable<{ suppliers: Supplier[]; meta: Meta }> {
    const httpParams = createParams(params);
    return this.http
      .get<SupplierPageResponse>(this.base, { params: httpParams })
      .pipe(map(res => ({ suppliers: res.data, meta: res.meta })));
  }

  getNames(type?: PurchaseOrderType): Observable<{ data: { id: string; name: string }[] }> {
    const httpParams = createParams({ type });
    return this.http.get<{ data: { id: string; name: string }[] }>(`${this.base}/names`, { params: httpParams });
  }

  get(id: string): Observable<Supplier> {
    return this.http.get<Supplier>(`${this.base}/${id}`);
  }

  create(dto: CreateSupplierRequestRaw): Observable<Supplier> {
    return this.http.post<Supplier>(this.base, dto);
  }

  update(id: string, dto: UpdateSupplierRequest): Observable<Supplier> {
    return this.http.patch<Supplier>(`${this.base}/${id}`, dto);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  indexSupplierStocks(
    params?: SupplierStocksIndexRequestRaw
  ): Observable<{ supplierStocks: SupplierStockIndexRow[]; meta: Meta }> {
    const httpParams = createParams(params);
    return this.http
      .get<SupplierStockIndexResponse>('inventory/supplier-stocks', { params: httpParams })
      .pipe(map(res => ({ supplierStocks: res.data, meta: res.meta })));
  }

  getSupplierStocks(variationId: number): Observable<SupplierStocksDetailsResponse> {
    return this.http.get<SupplierStocksDetailsResponse>(
      `inventory/items/${variationId}/suppliers`
    );
  }

  saveSupplierStocks(
    variationId: number,
    payload: UpdateSupplierStocksRequestRaw
  ): Observable<{ message: string; lastUpdated: string; lastUpdatedBy: string | null }> {
    const parsedPayload = UpdateSupplierStocksRequestSchemaRaw.parse(payload);
    return this.http.put<{ message: string; lastUpdated: string; lastUpdatedBy: string | null }>(
      `inventory/items/${variationId}/suppliers`,
      parsedPayload
    );
  }

  adjustCredit(id: string, amount: number): Observable<Supplier> {
    return this.http.patch<Supplier>(`${this.base}/${id}/credit`, { amount });
  }

  getUndeliveredItems(params: {
    supplier_id: string;
    query?: string;
    page?: number;
    page_size?: number;
  }): Observable<UndeliveredPurchaseOrderItemsResponse> {
    const httpParams = createParams(params);
    return this.http.get<UndeliveredPurchaseOrderItemsResponse>(
      'undelivered-purchase-order-items',
      { params: httpParams }
    );
  }

  addUndeliveredItem(payload: {
    supplier_id: string;
    variation_id: number;
    amount: number;
  }): Observable<UndeliveredPurchaseOrderItem> {
    return this.http.patch<UndeliveredPurchaseOrderItem>(
      'undelivered-purchase-order-items/add',
      payload
    );
  }

  decreaseUndeliveredItem(payload: {
    supplier_id: string;
    variation_id: number;
    amount: number;
  }): Observable<UndeliveredPurchaseOrderItem> {
    return this.http.patch<UndeliveredPurchaseOrderItem>(
      'undelivered-purchase-order-items/decrease',
      payload
    );
  }
}
