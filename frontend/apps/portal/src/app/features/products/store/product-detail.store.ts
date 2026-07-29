import { inject } from '@angular/core';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { tapResponse } from '@ngrx/operators';
import { pipe, switchMap, tap, Observable } from 'rxjs';
import { ProductApiService } from '../services/product-api';
import { VariationApiService } from '../services/variation-api';
import { ProductImageApiService } from '../services/product-image-api';
import {FileDto, Product, Variation, WarehousePrice} from '@pentacore/models';
import {
  ProductUpdateBasicInfoRequest,
  ProductUpdateIncrementRequest,
  ProductUpdateReturnPolicyRequest,
} from '@pentacore/validators';

interface ProductDetailState {
  productInfo: Product | null;
  loading: boolean;
  notFound: boolean;
}

export const ProductDetailStore = signalStore(
  withState<ProductDetailState>({
    productInfo: null,
    loading: false,
    notFound: false,
  }),

  withMethods(
    (
      store,
      api = inject(ProductApiService),
      variationApi = inject(VariationApiService),
      imageApi = inject(ProductImageApiService)
    ) => ({
      load: rxMethod<string | number>(
        pipe(
          tap(() => patchState(store, { loading: true, notFound: false })),
          switchMap(id =>
            api.get(id).pipe(
              tapResponse({
                next: productInfo => patchState(store, { productInfo, loading: false }),
                error: () => patchState(store, { loading: false, notFound: true }),
              })
            )
          )
        )
      ),

      updateBasicInfo(dto: ProductUpdateBasicInfoRequest): ReturnType<typeof api.update> {
        const product = store.productInfo();
        if (!product) throw new Error('No product loaded');

        return api.update(product.id, dto).pipe(
          tap(updated => {
            const current = store.productInfo();
            if (!current) return;
            let updatedSubCategory = current.subCategory;
            if (dto.subCategoryId !== undefined) {
              if (dto.subCategoryId === null) {
                updatedSubCategory = null;
              } else {
                updatedSubCategory =
                  current.category?.subCategories?.find(sc => sc.id === dto.subCategoryId) ?? null;
              }
            }

            patchState(store, {
              productInfo: {
                ...current,
                name: updated.name ?? current.name,
                slug: updated.slug ?? current.slug,
                type: updated.type ?? current.type,
                subCategory: updatedSubCategory,
                subCategoryId: updated.subCategoryId ?? current.subCategoryId,
              },
            });
          })
        );
      },

      updateIncrement(dto: ProductUpdateIncrementRequest): ReturnType<typeof api.updateIncrement> {
        const product = store.productInfo();
        if (!product) throw new Error('No product loaded');

        return api.updateIncrement(product.id, dto).pipe(
          tap(updated => {
            const current = store.productInfo();
            if (!current) return;
            patchState(store, {
              productInfo: {
                ...current,
                increment: updated.increment ?? current.increment,
              },
            });
          })
        );
      },

      updateDescription(content: string): ReturnType<typeof api.updateDescription> {
        const product = store.productInfo();
        if (!product) throw new Error('No product loaded');

        return api.updateDescription(product.id, content).pipe(
          tap(() => {
            const current = store.productInfo();
            if (!current) return;
            patchState(store, {
              productInfo: {
                ...current,
                description: content,
              },
            });
          })
        );
      },

      updateReturnPolicy(
        dto: ProductUpdateReturnPolicyRequest
      ): ReturnType<typeof api.updateReturnPolicy> {
        const product = store.productInfo();
        if (!product) throw new Error('No product loaded');

        return api.updateReturnPolicy(product.id, dto).pipe(
          tap(updated => {
            const current = store.productInfo();
            if (!current) return;
            patchState(store, {
              productInfo: {
                ...current,
                returnPolicyId: updated.returnPolicyId,
                returnPolicy: updated.returnPolicy,
              },
            });
          })
        );
      },

      updateVariationAttributes(
        variationId: number,
        attributeValueIds: number[]
      ): ReturnType<typeof variationApi.update> {
        const product = store.productInfo();
        if (!product) throw new Error('No product loaded');

        return variationApi.update(product.id, variationId, { attributes: attributeValueIds }).pipe(
          tap(updated => {
            const current = store.productInfo();
            if (!current) return;
            patchState(store, {
              productInfo: {
                ...current,
                variations: (current.variations ?? []).map(v =>
                  v.id === variationId ? { ...v, ...updated } : v
                ),
              },
            });
          })
        );
      },

      setVariationPrice(
        variationId: number,
        dto: { price?: number; srp?: number }
      ): ReturnType<typeof variationApi.setPrice> {
        const product = store.productInfo();
        if (!product) throw new Error('No product loaded');

        return variationApi.setPrice(product.id, variationId, dto).pipe(
          tap(() => {
            const current = store.productInfo();
            if (!current) return;
            const updates = { ...dto } as Partial<Variation>;
            patchState(store, {
              productInfo: {
                ...current,
                variations: (current.variations ?? []).map(v =>
                  v.id === variationId ? { ...v, ...updates } : v
                ),
              },
            });
          })
        );
      },

      updateVariationWarehousePrice(
        variationId: number,
        warehouseId: string,
        price: number
      ): void {
        const current = store.productInfo();
        if (!current) return;
        patchState(store, {
          productInfo: {
            ...current,
            variations: (current.variations ?? []).map(v => {
              if (v.id !== variationId) return v;
              const existingPrices: WarehousePrice[] = v.prices ?? [];
              const priceIndex = existingPrices.findIndex(p => p.warehouseId === warehouseId);
              let newPrices: WarehousePrice[];
              if (priceIndex >= 0) {
                // Update existing warehouse price entry
                newPrices = existingPrices.map((p, i) =>
                  i === priceIndex ? { ...p, price } : p
                );
              } else {
                // Create a new warehouse price entry
                newPrices = [...existingPrices, { variationId, warehouseId, price }];
              }
              return { ...v, prices: newPrices };
            }),
          },
        });
      },

      createVariation(attributeValueIds: number[]): ReturnType<typeof variationApi.create> {
        const product = store.productInfo();
        if (!product) throw new Error('No product loaded');

        return variationApi.create(product.id, attributeValueIds).pipe(
          tap(created => {
            const current = store.productInfo();
            if (!current) return;
            patchState(store, {
              productInfo: {
                ...current,
                variations: [...(current.variations ?? []), created],
              },
            });
          })
        );
      },

      uploadImage(file: File): ReturnType<typeof imageApi.upload> {
        const product = store.productInfo();
        if (!product) throw new Error('No product loaded');

        return imageApi.upload(product.id, file).pipe(
          tap(createdImage => {
            const current = store.productInfo();
            if (!current) return;
            const mappedImage = {
              id: createdImage.id,
              url: createdImage.url,
              order: createdImage.order ?? 0,
              productId: product.id,
            };
            patchState(store, {
              productInfo: {
                ...current,
                images: [...(current.images ?? []), mappedImage as unknown as FileDto],
              },
            });
          })
        );
      },

      setDefaultImage(imageId: string): ReturnType<typeof imageApi.setDefault> {
        const product = store.productInfo();
        if (!product) throw new Error('No product loaded');

        return imageApi.setDefault(product.id, imageId).pipe(
          tap(() => {
            const current = store.productInfo();
            if (!current) return;
            patchState(store, {
              productInfo: {
                ...current,
                thumbnailFileId: imageId,
              },
            });
          })
        );
      },

      deleteImage(imageId: string): Observable<void> {
        const product = store.productInfo();
        if (!product) throw new Error('No product loaded');

        return imageApi.delete(product.id, imageId).pipe(
          tap(() => {
            const current = store.productInfo();
            if (!current) return;

            patchState(store, {
              productInfo: {
                ...current,
                thumbnailFileId:
                  current.thumbnailFileId === imageId ? null : current.thumbnailFileId,
                images: current.images?.filter(img => img.id !== imageId) ?? [],
                variations:
                  current.variations?.map(v =>
                    v.image?.id === imageId ? { ...v, image: null } : v
                  ) ?? [],
              },
            });
          })
        );
      },

      setVariationImage(variationId: number, imageId: string): Observable<void> {
        const product = store.productInfo();
        if (!product) throw new Error('No product loaded');

        return variationApi.setImage(product.id, variationId, imageId).pipe(
          tap(() => {
            const current = store.productInfo();
            if (!current) return;

            const image = current.images?.find(img => img.id === imageId) ?? null;

            patchState(store, {
              productInfo: {
                ...current,
                variations:
                  current.variations?.map(v =>
                    v.id === variationId ? { ...v, image, imageId } : v
                  ) ?? [],
              },
            });
          })
        );
      },

      removeVariationImage(variationId: number): Observable<void> {
        const product = store.productInfo();
        if (!product) throw new Error('No product loaded');

        return variationApi.removeImage(product.id, variationId).pipe(
          tap(() => {
            const current = store.productInfo();
            if (!current) return;

            patchState(store, {
              productInfo: {
                ...current,
                variations:
                  current.variations?.map(v =>
                    v.id === variationId ? { ...v, image: null, imageId: null } : v
                  ) ?? [],
              },
            });
          })
        );
      },

      setDefaultVariation(variationId: number): ReturnType<typeof api.updateDefaultVariation> {
        const product = store.productInfo();
        if (!product) throw new Error('No product loaded');

        return api.updateDefaultVariation(product.id, variationId).pipe(
          tap(() => {
            const current = store.productInfo();
            if (!current) return;

            patchState(store, {
              productInfo: {
                ...current,
                defaultVariationId: variationId,
              },
            });
          })
        );
      },

      deleteVariation(variationId: number): Observable<void> {
        const product = store.productInfo();
        if (!product) throw new Error('No product loaded');

        return variationApi.delete(product.id, variationId).pipe(
          tap(() => {
            const current = store.productInfo();
            if (!current) return;

            patchState(store, {
              productInfo: {
                ...current,
                variationsCount: Math.max(0, (current.variationsCount ?? 0) - 1),
                variations: current.variations?.filter(v => v.id !== variationId) ?? [],
              },
            });
          })
        );
      },
    })
  )
);
