import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  ProductCreateRequest,
  ProductIndexParamsRaw,
  ProductUpdateBasicInfoRequest,
  ProductUpdateIncrementRequest,
  ProductUpdateReturnPolicyRequest,
} from '@pentacore/validators';
import { Meta, Product } from '@pentacore/models';
import { map, Observable } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';

// Shape returned by AdonisJS paginate(), wrapped in the controller's { data } envelope
interface ProductPageResponse {
  meta: Meta;
  data: Product[];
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
      .pipe(map(res => ({ products: res.data, meta: res.meta })));
  }

  get(id: string | number): Observable<Product> {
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
    return this.http.patch<void>(`${this.base}/${id}/associate-variation/${variationId}`, {});
  }

  updateDefaultVariation(id: number, variationId: number) {
    return this.http.patch<void>(`${this.base}/${id}/default-variation/${variationId}`, {});
  }

  updateDescription(id: number, content: string) {
    return this.http.patch<void>(`${this.base}/${id}/update-description`, { description: content });
  }

  updateIncrement(id: number, dto: ProductUpdateIncrementRequest) {
    return this.http.patch<Product>(`${this.base}/${id}/update-increment`, dto);
  }

  updateReturnPolicy(id: number, dto: ProductUpdateReturnPolicyRequest) {
    return this.http.patch<Product>(`${this.base}/${id}/return-policy`, dto);
  }
}
