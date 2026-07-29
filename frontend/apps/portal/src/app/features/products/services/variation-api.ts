import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  VariationCreateRequest,
  VariationSetPriceRequest,
  VariationUpdateRequest,
} from '@pentacore/validators';
import { Variation } from '@pentacore/models';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class VariationApiService {
  private http = inject(HttpClient);
  private base = 'products';

  private url(productId: number, id?: number): string {
    const base = `${this.base}/${productId}/variations`;
    return id !== undefined ? `${base}/${id}` : base;
  }

  getAll(productId: number, includeDeleted = false): Observable<Variation[]> {
    return this.http.get<Variation[]>(this.url(productId), {
      params: { include_deleted: String(includeDeleted) },
    });
  }

  get(productId: number, id: number, includeDeleted = false): Observable<Variation> {
    return this.http.get<Variation>(this.url(productId, id), {
      params: { include_deleted: String(includeDeleted) },
    });
  }

  create(productId: number, dto: VariationCreateRequest): Observable<Variation> {
    return this.http.post<Variation>(this.url(productId), dto);
  }

  update(productId: number, id: number, dto: VariationUpdateRequest): Observable<Variation> {
    return this.http.patch<Variation>(this.url(productId, id), dto);
  }

  delete(productId: number, id: number): Observable<void> {
    return this.http.delete<void>(this.url(productId, id));
  }

  restore(productId: number, id: number): Observable<void> {
    return this.http.patch<void>(`${this.url(productId, id)}/restore`, null);
  }

  setImage(productId: number, id: number, imageId: string): Observable<void> {
    return this.http.patch<void>(`${this.url(productId, id)}/set-image/${imageId}`, {});
  }

  removeImage(productId: number, id: number): Observable<void> {
    return this.http.patch<void>(`${this.url(productId, id)}/remove-image`, {});
  }

  setPrice(productId: number, id: number, dto: VariationSetPriceRequest): Observable<void> {
    return this.http.patch<void>(`${this.url(productId, id)}/set-price`, dto);
  }

  toggleAvailability(productId: number, id: number): Observable<Variation> {
    return this.http.patch<Variation>(`${this.url(productId, id)}/set-availability`, {});
  }

  updateWarehousePrice(warehouseId: string, id: number, price: number): Observable<unknown> {
    return this.http.put<unknown>(`warehouse/${warehouseId}/prices/${id}`, { price });
  }
}
