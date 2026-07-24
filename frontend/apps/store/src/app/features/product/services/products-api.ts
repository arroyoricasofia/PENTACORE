import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { Product as BackendProduct, ProductType, Measurement } from '@pentacore/models';

export interface ProductAttribute {
  name: string;
  values: string[];
}

export interface EdgebandingOption {
  id: number;
  name: string;
  image: string;
  stockMeters: number;
  costPerUnit: number;
  length: number;
}

export interface ProductDetailResponse {
  id: number;
  name: string;
  categoryId?: number | null;
  type?: ProductType;
  measurement?: Measurement | null;
  images: string[];
  stock: number;
  price: number;
  description: string;
  increment: number;
  attributes: ProductAttribute[];
  edgebanding: EdgebandingOption[];
  viewerCount: number;
  variations?: BackendProduct['variations'];
}

type ProductPageResponse = BackendProduct;

@Injectable({
  providedIn: 'root',
})
export class ProductsApi {
  private http = inject(HttpClient);
  private base = 'products';

  getProduct(id: string | number): Observable<ProductDetailResponse> {
    return this.http.get<ProductPageResponse>(`${this.base}/${id}`).pipe(
      map(res => {
        const p = res;

        const images: string[] = [];
        if (p.thumbnail) {
          images.push(p.thumbnail.url);
        }
        if (p.images && p.images.length > 0) {
          images.push(...p.images.filter(img => img.id !== p.thumbnail?.id).map(img => img.url));
        }

        const attributeMap = new Map<string, Set<string>>();
        p.variations?.forEach(v => {
          v.attributeValues?.forEach(av => {
            if (av.attribute) {
              if (!attributeMap.has(av.attribute.name)) {
                attributeMap.set(av.attribute.name, new Set<string>());
              }
              attributeMap.get(av.attribute.name)!.add(av.value);
            }
          });
        });

        const attributes: ProductAttribute[] = Array.from(attributeMap.entries()).map(
          ([name, valuesSet]) => ({
            name,
            values: Array.from(valuesSet),
          })
        );

        const edgebanding: EdgebandingOption[] = [
          {
            id: 9991,
            name: 'White Marine Laminated Plywood Edging',
            image: 'https://www.worldclasslaminate.com.ph/cdn/shop/products/EBT1.jpg',
            stockMeters: 500,
            costPerUnit: 18.0,
            length: 50,
          },
        ];

        // Calculate real total stock
        const totalStock =
          p.variations?.reduce(
            (sum, v) => sum + (v.stocks?.reduce((sSum, s) => sSum + (Number(s.good) || 0), 0) || 0),
            0
          ) || 0;

        return {
          id: p.id,
          name: p.name,
          categoryId: p.categoryId,
          type: p.type,
          measurement: p.measurement,
          images,
          stock: totalStock,
          price: p.defaultVariation?.price || 0,
          description: p.description || '',
          increment: p.increment ?? 1,
          attributes,
          edgebanding,
          viewerCount: Math.floor(Math.random() * 10) + 1,
          variations: p.variations,
        };
      })
    );
  }
}
