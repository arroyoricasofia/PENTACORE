import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface CustomerDiscountResponse {
  data: {
    userId: string;
    discount: number;
  };
}

@Injectable({
  providedIn: 'root',
})
export class CustomerDiscountsApiService {
  private http = inject(HttpClient);
  private base = 'customer-discounts';

  update(userId: string, discount: number): Observable<CustomerDiscountResponse> {
    return this.http.patch<CustomerDiscountResponse>(`${this.base}/${userId}`, { discount });
  }

  delete(userId: string): Observable<CustomerDiscountResponse> {
    return this.http.delete<CustomerDiscountResponse>(`${this.base}/${userId}`);
  }
}
