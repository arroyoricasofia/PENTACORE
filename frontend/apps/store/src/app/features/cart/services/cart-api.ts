import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { CartItem } from '@pentacore/models';
import { AddCartItemsRequest } from '@pentacore/validators';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class CartApiService {
  private http = inject(HttpClient);
  private baseUrl = `cart`;

  getCartItems(): Observable<CartItem[]> {
    return this.http.get<CartItem[]>(this.baseUrl);
  }

  addToCart(payload: AddCartItemsRequest): Observable<CartItem> {
    return this.http.post<CartItem>(this.baseUrl, payload);
  }

  increment(id: number): Observable<void> {
    return this.http.patch<void>(`${this.baseUrl}/increment/${id}`, {});
  }

  decrement(id: number): Observable<void> {
    return this.http.patch<void>(`${this.baseUrl}/decrement/${id}`, {});
  }

  updateQuantity(id: number, quantity: number): Observable<void> {
    return this.http.put<void>(`cart/${id}`, { quantity });
  }

  toggleCheck(id: number): Observable<boolean> {
    return this.http.patch<boolean>(`${this.baseUrl}/check/${id}`, {});
  }

  removeItem(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}
