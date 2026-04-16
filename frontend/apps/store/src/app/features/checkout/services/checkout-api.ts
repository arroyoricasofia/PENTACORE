import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Variation, Warehouse } from '@pentacore/models';
import { CustomerOrderCreateRequest } from '@pentacore/validators';
import { Observable } from 'rxjs';

export interface CustomerOrderResponse {
  id: string;
  trackingId?: string;
  paymentUrl?: string | null;
  totalAmount?: string;
  shippingMethod?: string;
}

@Injectable({
  providedIn: 'root',
})
export class CheckoutApi {
  private http = inject(HttpClient);

  getVariationStocks(ids: number[]): Observable<Variation[]> {
    return this.http.get<Variation[]>(`variations/stock`, {
      params: { ids: ids.join(',') },
    });
  }

  getPickupAvailability(requirements: { variationId: number, quantity: number }[]): Observable<{warehouse: Warehouse, status: 'FULL' | 'PARTIAL' | 'NONE' }[]> {
    return this.http.post<{warehouse: Warehouse, status: 'FULL' | 'PARTIAL' | 'NONE' }[]>(`variations/pickup-availability`, { items: requirements });
  }

  createOrder(payload: CustomerOrderCreateRequest): Observable<CustomerOrderResponse> {
    return this.http.post<CustomerOrderResponse>('customer-orders', payload);
  }
}
