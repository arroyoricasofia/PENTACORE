import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  CreateCouponRequest,
  GiveCouponRequest,
  PageRequest,
  UpdatePercentageCouponRequest,
  UpdateValueCouponRequest,
} from '@pentacore/validators';
import { Meta, Coupon, CouponType } from '@pentacore/models';
import { map, Observable } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';

interface CouponPageResponse {
  meta: Meta;
  data: Coupon[];
}

export interface GiveCouponResponse {
  given: number;
  couponCode: string;
  userId: string;
}

@Injectable({
  providedIn: 'root',
})
export class CouponApiService {
  private http = inject(HttpClient);
  private base = 'coupons';

  // --- Base Coupons ---
  getAll(
    params?: PageRequest & {
      type?: CouponType;
      status?: ('ACTIVE' | 'INACTIVE')[];
      isPrivate?: boolean;
    }
  ): Observable<{ coupons: Coupon[]; meta: Meta }> {
    const httpParams = createParams(params);

    return this.http
      .get<CouponPageResponse>(this.base, { params: httpParams })
      .pipe(map(res => ({ coupons: res.data, meta: res.meta })));
  }

  get(id: string | number): Observable<Coupon> {
    return this.http.get<Coupon>(`${this.base}/${id}`);
  }

  getActiveUsers(
    id: string | number,
    params?: Partial<PageRequest>
  ): Observable<{ meta: Meta; data: Record<string, unknown>[] }> {
    const httpParams = createParams(params);
    return this.http.get<{ meta: Meta; data: Record<string, unknown>[] }>(
      `${this.base}/${id}/active-users`,
      {
        params: httpParams,
      }
    );
  }

  getUsageHistory(
    id: string | number,
    params?: Partial<PageRequest>
  ): Observable<{ meta: Meta; data: Record<string, unknown>[] }> {
    const httpParams = createParams(params);
    return this.http.get<{ meta: Meta; data: Record<string, unknown>[] }>(
      `${this.base}/${id}/usage-history`,
      {
        params: httpParams,
      }
    );
  }

  create(dto: CreateCouponRequest): Observable<Coupon> {
    return this.http.post<Coupon>(this.base, dto);
  }

  delete(id: string | number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  giveCoupon(couponId: string, dto: GiveCouponRequest): Observable<GiveCouponResponse> {
    return this.http.post<GiveCouponResponse>(`${this.base}/${couponId}/give`, dto);
  }

  // --- Value Coupons ---
  getValueCoupon(id: string | number): Observable<Coupon> {
    return this.http.get<Coupon>(`value-coupons/${id}`);
  }

  updateValueCoupon(id: string | number, dto: UpdateValueCouponRequest): Observable<Coupon> {
    return this.http.patch<Coupon>(`value-coupons/${id}`, dto);
  }

  // --- Percentage Coupons ---
  getPercentageCoupon(id: string | number): Observable<Coupon> {
    return this.http.get<Coupon>(`percentage-coupons/${id}`);
  }

  updatePercentageCoupon(
    id: string | number,
    dto: UpdatePercentageCouponRequest
  ): Observable<Coupon> {
    return this.http.patch<Coupon>(`percentage-coupons/${id}`, dto);
  }
}
