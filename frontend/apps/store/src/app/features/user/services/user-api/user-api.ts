import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Address, CustomerCouponWithDetails, CustomerProfile, User } from '@pentacore/models';
import { AddressDto } from '@pentacore/validators';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class UserApi {
  private http = inject(HttpClient);

  getAddresses(userId: string): Observable<Address[]> {
    return this.http.get<Address[]>(`customers/${userId}/addresses`);
  }

  getCustomer(userId: string): Observable<User> {
    return this.http.get<User>(`customers/${userId}`);
  }

  storeAddress(userId: string, address: Omit<AddressDto, 'userId'>): Observable<Address> {
    return this.http.post<Address>(`customers/${userId}/addresses`, address);
  }

  setDefaultShippingAddress(
    userId: string,
    addressId: string
  ): Observable<CustomerProfile> {
    return this.http.patch<CustomerProfile>(
      `customers/${userId}/set-shipping-address/${addressId}`,
      {}
    );
  }

  getActiveCoupons(): Observable<CustomerCouponWithDetails[]> {
    return this.http.get<CustomerCouponWithDetails[]>('customer/coupons/active');
  }
}
