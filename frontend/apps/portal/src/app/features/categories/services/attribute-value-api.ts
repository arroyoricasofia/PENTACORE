import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { AttributeValue } from '@pentacore/models';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

@Injectable({
  providedIn: 'root',
})
export class AttributeValueApiService {
  private http = inject(HttpClient);
  private base = 'categories';

  private url(categoryId: number, attributeId: number, id?: number): string {
    const base = `${this.base}/${categoryId}/attributes/${attributeId}/values`;
    return id !== undefined ? `${base}/${id}` : base;
  }

  getAll(categoryId: number, attributeId: number): Observable<AttributeValue[]> {
    return this.http.get<{ attributeValues: AttributeValue[] }>(this.url(categoryId, attributeId)).pipe(
      map(res => res.attributeValues)
    );
  }

  create(categoryId: number, attributeId: number, values: string[]): Observable<AttributeValue[]> {
    return this.http.post<{ attributeValues: AttributeValue[] }>(this.url(categoryId, attributeId), values).pipe(
      map(res => res.attributeValues)
    );
  }

  update(
    categoryId: number,
    attributeId: number,
    id: number,
    value: string
  ): Observable<AttributeValue> {
    return this.http.patch<AttributeValue>(this.url(categoryId, attributeId, id), value);
  }

  delete(categoryId: number, attributeId: number, id: number): Observable<void> {
    return this.http.delete<void>(this.url(categoryId, attributeId, id));
  }
}
