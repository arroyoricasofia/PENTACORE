import { inject, Injectable } from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {
  ProductCreateRequest,
  ProductIndexParamsRaw,
  ProductUpdateBasicInfoRequest,
} from '@pentacore/validators';
import {Meta, Product} from '@pentacore/models';
import {map, Observable} from 'rxjs';
import {createParams} from '../../../shared/utils/create-params';

// Shape returned by AdonisJS paginate(), wrapped in the controller's { data } envelope
interface ProductPageResponse {
  data: {
    meta: Meta;
    data: Product[];
  };
}

// Shape returned by controller show/store, wrapped in { data }
interface ProductResponse {
  data: Product;
}

@Injectable({
  providedIn: 'root',
})
export class ProductApiService {
  private http = inject(HttpClient);
  private base = 'products';

  getAll(params?: ProductIndexParamsRaw): Observable<{ products: Product[]; meta: Meta }> {
    const httpParams = createParams(params);

    return this.http
      .get<ProductPageResponse>(this.base, { params: httpParams })
      .pipe(map(res => ({ products: res.data.data, meta: res.data.meta })));
  }

  get(id: string | number): Observable<Product> {
    return this.http.get<ProductResponse>(`${this.base}/${id}`).pipe(map(res => res.data));
  }

  create(dto: ProductCreateRequest) {
    return this.http.post<ProductResponse>(this.base, dto).pipe(map(res => res.data));
  }

  update(id: number, dto: ProductUpdateBasicInfoRequest) {
    return this.http.patch<ProductResponse>(`${this.base}/${id}`, dto).pipe(map(res => res.data));
  }

  delete(id: number) {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  restore(id: number) {
    return this.http.patch<void>(`${this.base}/${id}/restore`, null);
  }

  updateAssociatedVariation(id: number, variationId: number) {
    return this.http.patch<void>(`${this.base}/${id}/associate-variation/${variationId}`, {});
  }

  updateDefaultVariation(id: number, variationId: number) {
    return this.http.patch<void>(`${this.base}/${id}/default-variation/${variationId}`, {});
  }

  updateDescription(id: number, content: string) {
    return this.http.patch<void>(`${this.base}/${id}/update-description`, { description: content });
  }
}
