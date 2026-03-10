import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ProductImage } from '@pentacore/models';
import { map, Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class ProductImageApiService {
  private http = inject(HttpClient);
  private base = 'products';

  upload(productId: number, file: File): Observable<ProductImage> {
    const formData = new FormData();
    formData.append('image', file);

    return this.http
      .post<{ data: ProductImage }>(`${this.base}/${productId}/images`, formData)
      .pipe(map(res => res.data));
  }

  delete(productId: number, imageId: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${productId}/images/${imageId}`);
  }

  setDefault(productId: number, imageId: number): Observable<void> {
    return this.http.patch<void>(`${this.base}/${productId}/images/${imageId}/default`, {});
  }
}
