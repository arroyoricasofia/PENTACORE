import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Meta, Product } from '@pentacore/models';
import { Observable, map } from 'rxjs';
import { ProductIndexParamsRaw } from '@pentacore/validators';
import { createParams } from '../../../shared/utils/create-params';

interface ProductPageResponse {
    meta: Meta;
    data: Product[];
}

@Injectable({
  providedIn: 'root',
})
export class ShopApi {
  private http = inject(HttpClient);
  private base = 'products';

  getAll(params?: ProductIndexParamsRaw): Observable<{ products: Product[]; meta: Meta }> {
    const httpParams = createParams(params);
    return this.http
      .get<ProductPageResponse>(this.base, { params: httpParams })
      .pipe(map(res => ({ products: res.data ?? [], meta: res.meta })));
  }

  getProduct(slug: string): Observable<Product> {
    return this.http.get<Product>(`${this.base}/${slug}`);
  }
}
