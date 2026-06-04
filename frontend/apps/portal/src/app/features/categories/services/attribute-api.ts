import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { AttributeCreateRequest, VariationAttributeUpdateRequest } from '@pentacore/validators';
import { Attribute } from '@pentacore/models';
import { Observable, map } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class AttributeApiService {
  private http = inject(HttpClient);
  private base = 'categories';

  private url(categoryId: number, id?: number): string {
    const base = `${this.base}/${categoryId}/attributes`;
    return id !== undefined ? `${base}/${id}` : base;
  }

  create(categoryId: number, dto: AttributeCreateRequest): Observable<Attribute[]> {
    return this.http
      .post<{ attribute: Attribute[] }>(this.url(categoryId), dto)
      .pipe(map(response => response.attribute));
  }

  update(
    categoryId: number,
    id: number,
    dto: VariationAttributeUpdateRequest
  ): Observable<Attribute> {
    return this.http.patch<Attribute>(this.url(categoryId, id), dto);
  }

  delete(categoryId: number, id: number): Observable<void> {
    return this.http.delete<void>(this.url(categoryId, id));
  }
}
