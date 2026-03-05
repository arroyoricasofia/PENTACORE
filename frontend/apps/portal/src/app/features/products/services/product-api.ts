import { inject, Injectable } from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {
  ProductCreateRequest,
  ProductIndexParamsRaw,
  ProductUpdateBasicInfoRequest,
} from '@pentacore/validators';
import {Product} from '@pentacore/models';
import {Observable} from 'rxjs';
import {createParams} from '../../../shared/utils/create-params';

@Injectable({
  providedIn: 'root',
})
export class ProductApiService {
  private http = inject(HttpClient);
  private base = 'products';

  getAll(params?: ProductIndexParamsRaw): Observable<Product[]> {
    const httpParams = createParams(params);

    return this.http.get<Product[]>(this.base, { params: httpParams })
  }

  get(id: string | number) {
    return this.http.get<Product>(`${this.base}/${id}`);
  }

  create(dto: ProductCreateRequest) {
    return this.http.post<Product>(this.base, dto);
  }

  update(id: number, dto: ProductUpdateBasicInfoRequest) {
    return this.http.patch<Product>(`${this.base}/${id}`, dto);
  }

  delete(id: number) {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  restore(id: number) {
    return this.http.patch<void>(`${this.base}/${id}/restore`, null);
  }

  updateAssociatedVariation(id: number, variationId: number) {
    return this.http.patch<void>(`${this.base}/${id}/associate-variation/${variationId}`, { });
  }

  updateDefaultVariation(id: number, variationId: number) {
    return this.http.patch<void>(`${this.base}/${id}/default-variation/${variationId}`, { });
  }

  updateDescription(id: number, content: string) {
    return this.http.patch<void>(`${this.base}/${id}/update-description`, { description: content });
  }
}
