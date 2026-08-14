import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { Variation as BackendVariation } from '@pentacore/models';
import { getDefaultPrice } from '../../../shared/utils/get-default-price';

export interface VariationDetailResponse {
  id: number;
  productId: number;
  name: string;
  sku: string;
  price: number;
  stock: number;
  attributes: { name: string; value: string }[];
  image: string;
}

type VariationPageResponse = BackendVariation;

@Injectable({
  providedIn: 'root',
})
export class VariationApi {
  private http = inject(HttpClient);
  private base = 'products';

  getVariation(productId: number, variationId: number): Observable<VariationDetailResponse> {
    return this.http
      .get<VariationPageResponse>(`${this.base}/${productId}/variations/${variationId}`)
      .pipe(
        map(res => {
          const v = res;
          return {
            id: v.id,
            productId: v.productId,
            name: v.name || '',
            sku: v.sku,
            price: getDefaultPrice(v),
            stock: 10,
            image: v.image?.url || '',
            attributes:
              v.attributeValues?.map(av => ({
                name: av.attribute?.name || '',
                value: av.value,
              })) || [],
          };
        })
      );
  }
}
