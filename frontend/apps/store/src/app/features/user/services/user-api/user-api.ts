import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Address, CustomerCouponWithDetails, CustomerProfile, User } from '@pentacore/models';
import { AddressDto, AddressUpdateRequest } from '@pentacore/validators';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

@Injectable({
  providedIn: 'root',
})
export class UserApi {
  private http = inject(HttpClient);

  getAddresses(userId: string): Observable<Address[]> {
    return this.http
      .get<{ data: Address[] } | Address[]>(`customers/${userId}/addresses`)
      .pipe(map(res => (Array.isArray(res) ? res : res?.data || [])));
  }

  getCustomer(userId: string): Observable<User> {
    return this.http
      .get<{ data: User } | User>(`customers/${userId}`)
      .pipe(map(res => ('data' in res && res.data ? res.data : (res as User))));
  }

  storeAddress(
    userId: string,
    address: Partial<Omit<AddressDto, 'userId'>> & { addressLine: string }
  ): Observable<Address> {
    return this.http
      .post<{ data: Address } | Address>(`customers/${userId}/addresses`, address)
      .pipe(map(res => ('data' in res && res.data ? res.data : (res as Address))));
  }

  updateAddress(
    userId: string,
    addressId: string,
    address: AddressUpdateRequest
  ): Observable<Address> {
    return this.http
      .patch<{ data: Address } | Address>(`customers/${userId}/addresses/${addressId}`, address)
      .pipe(map(res => ('data' in res && res.data ? res.data : (res as Address))));
  }

  deleteAddress(userId: string, addressId: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`customers/${userId}/addresses/${addressId}`);
  }

  setDefaultShippingAddress(userId: string, addressId: string): Observable<CustomerProfile> {
    return this.http
      .patch<{ data: CustomerProfile } | CustomerProfile>(
        `customers/${userId}/set-shipping-address/${addressId}`,
        {}
      )
      .pipe(map(res => ('data' in res && res.data ? res.data : (res as CustomerProfile))));
  }

  setDefaultBillingAddress(userId: string, addressId: string): Observable<CustomerProfile> {
    return this.http
      .patch<{ data: CustomerProfile } | CustomerProfile>(
        `customers/${userId}/set-billing-address/${addressId}`,
        {}
      )
      .pipe(map(res => ('data' in res && res.data ? res.data : (res as CustomerProfile))));
  }

  getActiveCoupons(): Observable<CustomerCouponWithDetails[]> {
    return this.http.get<CustomerCouponWithDetails[]>('customer/coupons/active');
  }

  getAvailableCoupons(): Observable<CustomerCouponWithDetails[]> {
    return this.http.get<CustomerCouponWithDetails[]>('customer/coupons/available');
  }

  claimCoupon(couponId: string): Observable<CustomerCouponWithDetails> {
    return this.http.post<CustomerCouponWithDetails>(`customer/coupons/${couponId}/claim`, {});
  }

  claimCouponByCode(code: string): Observable<CustomerCouponWithDetails> {
    return this.http.post<CustomerCouponWithDetails>('customer/coupons/claim-by-code', { code });
  }
}
