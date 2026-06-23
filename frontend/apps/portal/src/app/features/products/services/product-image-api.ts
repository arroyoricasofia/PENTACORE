import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FileDto } from '@pentacore/models';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class ProductImageApiService {
  private http = inject(HttpClient);
  private base = 'products';

  upload(productId: number, file: File): Observable<FileDto> {
    const formData = new FormData();
    formData.append('image', file);

    return this.http.post<FileDto>(`${this.base}/${productId}/images`, formData);
  }

  delete(productId: number, imageId: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${productId}/images/${imageId}`);
  }

  setDefault(productId: number, imageId: string): Observable<void> {
    return this.http.patch<void>(`${this.base}/${productId}/images/${imageId}/default`, {});
  }
}

