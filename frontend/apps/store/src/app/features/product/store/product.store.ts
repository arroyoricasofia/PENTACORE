import { computed, inject, Injector } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { tapResponse } from '@ngrx/operators';
import { pipe, switchMap, tap } from 'rxjs';
import { ProductsApi, ProductDetailResponse, EdgebandingOption } from '../services/products-api';
import { AttributeValue } from '@pentacore/models';
import { getDefaultPrice, hasCustomerDiscount, getOriginalRetailPrice } from '../../../shared/utils/get-default-price';

export interface ProductState {
  product: ProductDetailResponse | null;
  selectedAttributes: Record<string, string>;
  selectedWarehouseId: string | null;
  quantity: number;
  selectedEdgebanding: EdgebandingOption[];
  edgebandingLengths: Record<number, number>;
  edgebandingQuantities: Record<number, number>;
  activeTab: 'description' | 'returnPolicies';
  loading: boolean;
  error: string | null;
}

const initialState: ProductState = {
  product: null,
  selectedAttributes: {},
  selectedWarehouseId: null,
  quantity: 1,
  selectedEdgebanding: [],
  edgebandingLengths: {},
  edgebandingQuantities: {},
  activeTab: 'description',
  loading: false,
  error: null,
};

export const ProductStore = signalStore(
  { providedIn: 'root' },
  withState<ProductState>(initialState),

  withComputed(store => ({
    currentVariation: computed(() => {
      const product = store.product();
      if (!product || !product.variations) return null;

      const selected = store.selectedAttributes();

      return (
        product.variations.find(v => {
          return Object.entries(selected).every(([attrName, attrValue]) => {
            return v.attributeValues?.some(
              (av: AttributeValue) => av.attribute?.name === attrName && av.value === attrValue
            );
          });
        }) || null
      );
    }),

    availableWarehouses: computed(() => {
      const product = store.product();
      if (!product || !product.variations) return [];

      const map = new Map<string, { id: string; name: string; isDefault: boolean }>();
      for (const v of product.variations) {
        if (v.prices) {
          for (const p of v.prices) {
            if (p.warehouseId && !map.has(p.warehouseId)) {
              map.set(p.warehouseId, {
                id: p.warehouseId,
                name: p.warehouse?.name || `Warehouse ${p.warehouseId.substring(0, 6)}`,
                isDefault: p.warehouse?.isDefault ?? false,
              });
            }
          }
        }
        if (v.stocks) {
          for (const s of v.stocks) {
            if (s.warehouseId && !map.has(s.warehouseId)) {
              const wh = (s as unknown as Record<string, unknown>)['warehouse'] as
                | { id: string; name?: string; isDefault?: boolean }
                | undefined;
              map.set(s.warehouseId, {
                id: s.warehouseId,
                name: wh?.name || `Warehouse ${s.warehouseId.substring(0, 6)}`,
                isDefault: wh?.isDefault ?? false,
              });
            }
          }
        }
      }
      const warehouses = Array.from(map.values());
      return warehouses.sort((a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0));
    }),

    totalEdgebandingCost: computed(() => {
      const selected = store.selectedEdgebanding();
      const lengths = store.edgebandingLengths();
      const quantities = store.edgebandingQuantities();
      return selected.reduce((total, option) => {
        const length = lengths[option.id] || option.length;
        const qty = quantities[option.id] || 1;
        return total + length * option.costPerUnit * qty;
      }, 0);
    }),
  })),

  withComputed(store => ({
    productIncrement: computed(() => store.product()?.increment ?? 1),
    hasCustomerDiscount: computed(() => hasCustomerDiscount(store.currentVariation())),
    originalRetailPrice: computed(() => getOriginalRetailPrice(store.currentVariation())),
    currentStock: computed(() => {
      const v = store.currentVariation();
      const selectedWhId = store.selectedWarehouseId();
      if (v) {
        if (selectedWhId && v.stocks) {
          const match = v.stocks.find(s => s.warehouseId === selectedWhId);
          if (match) {
            return Number(match.good) || 0;
          }
        }
        return v.maxStockQuantity ?? 0;
      }
      return store.product()?.stock ?? 0;
    }),
    unitPrice: computed(() => {
      const p = store.product();
      if (!p) return 0;
      const v = store.currentVariation();
      if (v) {
        // If customer has an active discount, it takes priority over warehouse price
        if (hasCustomerDiscount(v)) {
          return getDefaultPrice(v);
        }
        const selectedWhId = store.selectedWarehouseId();
        if (selectedWhId && v.prices) {
          const match = v.prices.find(price => price.warehouseId === selectedWhId);
          if (match && match.price != null) {
            return match.price;
          }
        }
        return getDefaultPrice(v);
      }
      return p.price ?? 0;
    }),
    totalPrice: computed(() => {
      const p = store.product();
      if (!p) return 0;
      const v = store.currentVariation();
      let price = 0;
      if (v) {
        // If customer has an active discount, it takes priority over warehouse price
        if (hasCustomerDiscount(v)) {
          price = getDefaultPrice(v);
        } else {
          const selectedWhId = store.selectedWarehouseId();
          if (selectedWhId && v.prices) {
            const match = v.prices.find(pObj => pObj.warehouseId === selectedWhId);
            price = match && match.price != null ? match.price : getDefaultPrice(v);
          } else {
            price = getDefaultPrice(v);
          }
        }
      } else {
        price = p.price ?? 0;
      }
      return price * store.quantity() + store.totalEdgebandingCost();
    }),
  })),

  withMethods((store, api = inject(ProductsApi), injector = inject(Injector)) => ({
    setSelectedWarehouse: (warehouseId: string | null) => {
      patchState(store, { selectedWarehouseId: warehouseId });
    },

    setAttribute: (attributeName: string, value: string) => {
      patchState(store, state => ({
        selectedAttributes: { ...state.selectedAttributes, [attributeName]: value },
      }));
    },

    setQuantity: (quantity: number) => {
      const increment = store.productIncrement();
      // Snap to the nearest valid multiple
      const snapped = Math.max(increment, Math.round(quantity / increment) * increment);
      patchState(store, { quantity: snapped });
    },

    toggleEdgebanding: (option: EdgebandingOption) => {
      patchState(store, state => {
        const isSelected = state.selectedEdgebanding.some(o => o.id === option.id);
        let currentSelected = [...state.selectedEdgebanding];
        const currentLengths = { ...state.edgebandingLengths };
        const currentQuantities = { ...state.edgebandingQuantities };

        if (isSelected) {
          currentSelected = currentSelected.filter(o => o.id !== option.id);
          delete currentLengths[option.id];
          delete currentQuantities[option.id];
        } else {
          currentSelected.push(option);
          currentLengths[option.id] = option.length;
          currentQuantities[option.id] = 1;
        }

        return {
          selectedEdgebanding: currentSelected,
          edgebandingLengths: currentLengths,
          edgebandingQuantities: currentQuantities,
        };
      });
    },

    setEdgebandingLength: (id: number, length: number) => {
      patchState(store, state => ({
        edgebandingLengths: { ...state.edgebandingLengths, [id]: length },
      }));
    },

    setEdgebandingQuantity: (id: number, quantity: number) => {
      patchState(store, state => ({
        edgebandingQuantities: { ...state.edgebandingQuantities, [id]: quantity },
      }));
    },

    setActiveTab: (tab: 'description' | 'returnPolicies') => {
      patchState(store, { activeTab: tab });
    },

    resetState: () => patchState(store, { ...initialState }),

    setProduct: (response: ProductDetailResponse) => {
      const initialAttributes: Record<string, string> = {};
      response.attributes?.forEach(attr => {
        if (attr.values.length > 0) {
          initialAttributes[attr.name] = attr.values[0];
        }
      });

      // Auto select default warehouse
      const map = new Map<string, { id: string; name: string; isDefault: boolean }>();
      if (response.variations) {
        for (const v of response.variations) {
          if (v.prices) {
            for (const p of v.prices) {
              if (p.warehouseId && !map.has(p.warehouseId)) {
                map.set(p.warehouseId, {
                  id: p.warehouseId,
                  name: p.warehouse?.name || `Warehouse ${p.warehouseId.substring(0, 6)}`,
                  isDefault: p.warehouse?.isDefault ?? false,
                });
              }
            }
          }
        }
      }
      const warehouses = Array.from(map.values()).sort(
        (a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0)
      );
      const defaultWh = warehouses[0] ?? null;

      patchState(store, {
        product: response,
        selectedAttributes: initialAttributes,
        selectedWarehouseId: defaultWh ? defaultWh.id : null,
        quantity: response.increment ?? 1,
        loading: false,
        error: null,
      });
    },

    loadProduct: rxMethod<string | number>(
      pipe(
        tap(_id => {
          patchState(store, { loading: true, error: null });
        }),
        switchMap(id =>
          api.getProduct(id).pipe(
            tapResponse({
              next: response => {
                const initialAttributes: Record<string, string> = {};
                response.attributes?.forEach(attr => {
                  if (attr.values.length > 0) {
                    initialAttributes[attr.name] = attr.values[0];
                  }
                });

                // Auto select default warehouse
                const map = new Map<string, { id: string; name: string; isDefault: boolean }>();
                if (response.variations) {
                  for (const v of response.variations) {
                    if (v.prices) {
                      for (const p of v.prices) {
                        if (p.warehouseId && !map.has(p.warehouseId)) {
                          map.set(p.warehouseId, {
                            id: p.warehouseId,
                            name: p.warehouse?.name || `Warehouse ${p.warehouseId.substring(0, 6)}`,
                            isDefault: p.warehouse?.isDefault ?? false,
                          });
                        }
                      }
                    }
                  }
                }
                const warehouses = Array.from(map.values()).sort(
                  (a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0)
                );
                const defaultWh = warehouses[0] ?? null;

                patchState(store, {
                  product: response,
                  selectedAttributes: initialAttributes,
                  selectedWarehouseId: defaultWh ? defaultWh.id : null,
                  quantity: response.increment ?? 1,
                  loading: false,
                  error: null,
                });
              },
              error: (err: unknown) => {
                console.error('[ProductStore] API error:', err);
                const errorMessage =
                  err instanceof Error
                    ? err.message
                    : ((err as { error?: { message?: string } })?.error?.message ??
                      'Failed to load product');
                patchState(store, { error: errorMessage, loading: false });
              },
            })
          )
        )
      ),
      { injector }
    ),
  }))
);
