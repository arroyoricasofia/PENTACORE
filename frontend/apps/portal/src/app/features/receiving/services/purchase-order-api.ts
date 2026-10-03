import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ConfirmPurchaseOrderRequest, PurchaseOrderCreateRequest } from '@pentacore/validators';
import { PurchaseOrder } from '@pentacore/models';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class PurchaseOrderApiService {
  private http = inject(HttpClient);
  private base = 'purchase-orders';

  create(dto: PurchaseOrderCreateRequest): Observable<PurchaseOrder> {
    return this.http.post<PurchaseOrder>(this.base, dto);
  }

  updateSupplier(id: string, supplierId: string): Observable<PurchaseOrder> {
    return this.http.patch<PurchaseOrder>(`${this.base}/${id}`, { supplierId });
  }

  confirm(id: string, dto: ConfirmPurchaseOrderRequest): Observable<void> {
    return this.http.post<void>(`${this.base}/${id}/confirm`, dto);
  }

  markAsPaid(
    id: number,
    payload: { credit_amount?: number }
  ): Observable<PurchaseOrder> {
    return this.http.patch<PurchaseOrder>(`${this.base}/${id}/paid`, payload);
  }
}

