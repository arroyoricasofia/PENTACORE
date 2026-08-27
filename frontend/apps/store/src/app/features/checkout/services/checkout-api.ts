import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import {
  Variation,
  Warehouse,
  WarehouseItemStatus,
  WarehouseAvailabilityStatus,
  ShippingFeeCalculationResult,
} from '@pentacore/models';
import {
  CustomerOrderCreateRequest,
  ShippingFeeCalculateParams,
} from '@pentacore/validators';
import { map, Observable } from 'rxjs';

export interface CustomerOrderResponse {
  id: string;
  trackingId?: string;
  totalAmount?: string;
  shippingMethod?: string;
}

export interface PickupAvailabilityItemDetail {
  variationId: number;
  quantity: number;
  available: number;
  itemStatus: WarehouseItemStatus;
}

export interface PickupAvailabilityResult {
  warehouse: Warehouse;
  status: WarehouseAvailabilityStatus;
  itemDetails: PickupAvailabilityItemDetail[];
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

  getPickupAvailability(
    requirements: { variationId: number; quantity: number }[]
  ): Observable<PickupAvailabilityResult[]> {
    return this.http.post<PickupAvailabilityResult[]>(`variations/pickup-availability`, {
      items: requirements,
    });
  }

  calculateShippingFee(
    params: ShippingFeeCalculateParams
  ): Observable<ShippingFeeCalculationResult> {
    return this.http
      .post<{ data: ShippingFeeCalculationResult } | ShippingFeeCalculationResult>(
        'shipping/calculate',
        params
      )
      .pipe(map((res) => ('data' in res ? res.data : res)));
  }

  createOrder(payload: CustomerOrderCreateRequest): Observable<CustomerOrderResponse> {
    return this.http.post<CustomerOrderResponse>('customer-orders', payload);
  }
}
