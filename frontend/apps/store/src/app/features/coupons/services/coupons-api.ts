import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { CustomerCouponWithDetails } from '@pentacore/models';
import { Observable, tap } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class CouponsApiService {
  private http = inject(HttpClient);
  private baseUrl = 'customer/coupons';

  readonly availableCount = signal<number>(0);

  getActiveCoupons(): Observable<CustomerCouponWithDetails[]> {
    return this.http.get<CustomerCouponWithDetails[]>(`${this.baseUrl}/active`);
  }

  getAvailableCoupons(): Observable<CustomerCouponWithDetails[]> {
    return this.http.get<CustomerCouponWithDetails[]>(`${this.baseUrl}/available`).pipe(
      tap(coupons => this.availableCount.set(coupons?.length || 0))
    );
  }

  refreshAvailableCount(): void {
    this.getAvailableCoupons().subscribe({
      next: coupons => this.availableCount.set(coupons?.length || 0),
      error: () => this.availableCount.set(0),
    });
  }

  claimCoupon(couponId: string): Observable<CustomerCouponWithDetails> {
    return this.http.post<CustomerCouponWithDetails>(`${this.baseUrl}/${couponId}/claim`, {}).pipe(
      tap(() => this.availableCount.update(c => Math.max(0, c - 1)))
    );
  }

  claimCouponByCode(code: string): Observable<CustomerCouponWithDetails> {
    return this.http.post<CustomerCouponWithDetails>(`${this.baseUrl}/claim-by-code`, { code }).pipe(
      tap(() => this.refreshAvailableCount())
    );
  }
}
