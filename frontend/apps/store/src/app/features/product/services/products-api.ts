import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import {
  Product as BackendProduct,
  ProductType,
  Measurement,
  Category,
  SubCategory,
  ReturnPolicy,
  Variation,
  FileDto,
} from '@pentacore/models';
import { getDefaultPrice } from '../../../shared/utils/get-default-price';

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
  slug: string;
  sku: string;
  isActive?: boolean | null;
  categoryId?: number | null;
  subCategoryId?: number | null;
  type?: ProductType;
  measurement?: Measurement | null;
  images: string[];
  thumbnail?: FileDto | null;
  stock: number;
  price: number;
  description: string;
  increment: number;
  attributes: ProductAttribute[];
  edgebanding: EdgebandingOption[];
  viewerCount: number;
  variations?: BackendProduct['variations'];
  defaultVariation?: Variation | null;
  category?: Category | null;
  subCategory?: SubCategory | null;
  returnPolicy?: ReturnPolicy | null;
  rawProduct?: BackendProduct;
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

        const defaultVar = p.defaultVariation || p.variations?.[0];
        const price = getDefaultPrice(defaultVar);
        const sku = defaultVar?.sku || `PROD-${p.id}`;

        return {
          id: p.id,
          name: p.name,
          slug: p.slug,
          sku,
          isActive: p.isActive,
          categoryId: p.categoryId,
          subCategoryId: p.subCategoryId,
          type: p.type,
          measurement: p.measurement,
          images,
          thumbnail: p.thumbnail,
          stock: totalStock,
          price,
          description: p.description || '',
          increment: p.increment ?? 1,
          attributes,
          edgebanding,
          viewerCount: Math.floor(Math.random() * 10) + 1,
          variations: p.variations,
          defaultVariation: p.defaultVariation,
          category: p.category,
          subCategory: p.subCategory,
          returnPolicy: p.returnPolicy,
          rawProduct: p,
        };
      })
    );
  }
}
