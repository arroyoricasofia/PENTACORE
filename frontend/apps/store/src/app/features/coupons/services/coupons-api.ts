import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { CustomerCouponWithDetails } from '@pentacore/models';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class CouponsApiService {
  private http = inject(HttpClient);
  private baseUrl = 'customer/coupons';

  getActiveCoupons(): Observable<CustomerCouponWithDetails[]> {
    return this.http.get<CustomerCouponWithDetails[]>(`${this.baseUrl}/active`);
  }

  getAvailableCoupons(): Observable<CustomerCouponWithDetails[]> {
    return this.http.get<CustomerCouponWithDetails[]>(`${this.baseUrl}/available`);
  }

  claimCoupon(couponId: string): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/${couponId}/claim`, {});
  }
}
