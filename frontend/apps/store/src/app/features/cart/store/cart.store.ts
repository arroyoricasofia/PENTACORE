import { computed, inject } from '@angular/core';
import {
  patchState,
  signalStore,
  withComputed,
  withHooks,
  withMethods,
  withState,
} from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { tapResponse } from '@ngrx/operators';
import { firstValueFrom, forkJoin, from, map, mergeMap, of, pipe, tap } from 'rxjs';
import { CartApiService } from '../services/cart-api';
import { CartItem as CartItemDto, CustomerProductDiscount, Variation } from '@pentacore/models';
import { AddCartItemsRequest } from '@pentacore/validators';
import { AuthService, AuthEventType } from '../../../core/services/auth-service';
import { MessageService } from 'primeng/api';
import { getImageUrl } from '../../../core/services/get-image-url';
import { getDefaultPrice } from '../../../shared/utils/get-default-price';

type RawVariationWithDiscounts = Variation & {
  customerProductDiscounts?: CustomerProductDiscount[] | CustomerProductDiscount | null;
};

export interface CartItem {
  id: number;
  productId: number;
  categoryId: number | null;
  variationId: number;
  name: string;
  price: number;
  quantity: number;
  increment: number;
  imageUrl: string;
  selected: boolean;
  specs: { label: string; value: string }[];
  measurement?: string | null;
  rawVariation?: CartItemDto['variation'];
}

export interface AddGuestCartItemPayload {
  productId?: number;
  categoryId?: number | null;
  variationId: number;
  quantity: number;
  name?: string;
  price?: number;
  increment?: number;
  imageUrl?: string;
  specs?: { label: string; value: string }[];
  measurement?: string | null;
}

export interface CartState {
  items: CartItem[];
  selectedWarehouseId: string | null;
  updatingItemIds: number[];
  isGlobalUpdating: boolean;
  loading: boolean;
  error: string | null;
}

const initialState: CartState = {
  items: [],
  selectedWarehouseId: null,
  updatingItemIds: [],
  isGlobalUpdating: false,
  loading: false,
  error: null,
};

const GUEST_CART_KEY = 'pentacore_guest_cart';

function getGuestCart(): CartItem[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const data = localStorage.getItem(GUEST_CART_KEY);
    return data ? (JSON.parse(data) as CartItem[]) : [];
  } catch {
    return [];
  }
}

function saveGuestCart(items: CartItem[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
  } catch (err) {
    console.error('Failed to save guest cart to localStorage:', err);
  }
}

function mapDtoToUi(dto: CartItemDto): CartItem {
  return {
    id: dto.id,
    productId: dto.variation?.productId || 0,
    categoryId: dto.variation?.product?.categoryId || 0,
    variationId: dto.variationId,
    name: dto.variation?.product?.name || dto.variation?.name || 'Unknown Product',
    price: getDefaultPrice(dto.variation),
    quantity: dto.quantity,
    increment: dto.variation?.product?.increment ?? 1,
    imageUrl: getImageUrl(dto.variation?.image?.url),
    selected: dto.checked,
    specs:
      dto.variation?.attributeValues?.map(
        (av: { attribute: { name?: string } | null; value: string }) => ({
          label: av.attribute?.name || 'Attribute',
          value: av.value,
        })
      ) || [],
    measurement:
      dto.variation?.product?.measurement ||
      dto.variation?.product?.category?.measurement ||
      null,
    rawVariation: dto.variation,
  };
}

function isCartItemDto(value: unknown): value is CartItemDto {
  return typeof value === 'object' && value !== null && 'id' in value;
}

function getErrorMessage(error: unknown, fallback: string): string {
  const source = error as { error?: { message?: string }; message?: string };
  return source.error?.message || source.message || fallback;
}

export interface CartWarehouseInfo {
  id: string;
  name: string;
  isDefault: boolean;
  /** Compact human-readable address string, e.g. "123 Main St, Dasmarinas, Cavite" */
  address?: string;
}

function formatWarehouseAddress(addr: Record<string, unknown> | null | undefined): string {
  if (!addr) return '';
  const parts: string[] = [];
  const line = (addr['addressLine'] ?? addr['address_line']) as string | undefined;
  const barangay = addr['barangay'] as string | undefined;
  const city = (addr['cityMunicipality'] ?? addr['city_municipality']) as string | undefined;
  const province = addr['province'] as string | undefined;
  if (line?.trim()) parts.push(line.trim());
  if (barangay?.trim()) parts.push(barangay.trim());
  if (city?.trim()) parts.push(city.trim());
  if (province?.trim() && province.trim().toLowerCase() !== city?.trim().toLowerCase()) parts.push(province.trim());
  return parts.join(', ');
}

export function extractWarehouses(items: CartItem[]): CartWarehouseInfo[] {
  const map = new Map<string, CartWarehouseInfo>();
  for (const item of items) {
    if (item.rawVariation?.prices) {
      for (const p of item.rawVariation.prices) {
        const wh = p.warehouse as unknown as Record<string, unknown> | undefined;
        const whId = String(p.warehouseId || wh?.['id'] || '');
        if (whId && p.price != null) {
          const addr = (wh?.['address'] ??
            (p.warehouse as unknown as Record<string, unknown>)?.['address']) as
            | Record<string, unknown>
            | null
            | undefined;
          const whName = (wh?.['name'] as string) || p.warehouse?.name;
          const isDefault = Boolean(
            wh?.['isDefault'] ?? wh?.['is_default'] ?? p.warehouse?.isDefault ?? false
          );
          const formattedAddr = formatWarehouseAddress(addr);

          const existing = map.get(whId);
          if (existing) {
            if (whName && (!existing.name || existing.name.startsWith('Warehouse '))) {
              existing.name = whName;
            }
            if (isDefault) existing.isDefault = true;
            if (formattedAddr && !existing.address) existing.address = formattedAddr;
          } else {
            map.set(whId, {
              id: whId,
              name: whName || `Warehouse ${whId.substring(0, 6)}`,
              isDefault,
              address: formattedAddr,
            });
          }
        }
      }
    }
    if (item.rawVariation?.stocks) {
      for (const s of item.rawVariation.stocks) {
        const wh =
          (s.warehouse as unknown as Record<string, unknown> | undefined) ||
          ((s as unknown as Record<string, unknown>)['warehouse'] as
            | Record<string, unknown>
            | undefined);
        const whId = String(s.warehouseId || wh?.['id'] || '');
        const isCarried =
          s.isActive ?? (s as unknown as Record<string, unknown>)['is_active'] ?? true;
        const isDefault = Boolean(wh?.['isDefault'] ?? wh?.['is_default'] ?? false);
        const whName = (wh?.['name'] as string) || s.warehouse?.name;
        const addr = wh?.['address'] as Record<string, unknown> | null | undefined;
        const formattedAddr = formatWarehouseAddress(addr);

        if (whId && (isCarried || isDefault)) {
          const existing = map.get(whId);
          if (existing) {
            if (whName && (!existing.name || existing.name.startsWith('Warehouse '))) {
              existing.name = whName;
            }
            if (isDefault) existing.isDefault = true;
            if (formattedAddr && !existing.address) existing.address = formattedAddr;
          } else {
            map.set(whId, {
              id: whId,
              name: whName || `Warehouse ${whId.substring(0, 6)}`,
              isDefault,
              address: formattedAddr,
            });
          }
        }
      }
    }
  }
  const warehouses = Array.from(map.values());
  return warehouses.sort((a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0));
}

export function resolveSelectedWarehouseId(
  items: CartItem[],
  currentWhId: string | null | undefined
): string | null {
  const warehouses = extractWarehouses(items);
  if (warehouses.length === 0) return null;
  if (currentWhId && warehouses.some(w => String(w.id) === String(currentWhId))) {
    return currentWhId;
  }
  const defaultWh = warehouses.find(w => w.isDefault) || warehouses[0];
  return defaultWh ? defaultWh.id : null;
}

export const CartStore = signalStore(
  { providedIn: 'root' },
  withState<CartState>(initialState),

  withComputed(store => ({
    availableWarehouses: computed(() => {
      return extractWarehouses(store.items());
    }),

    defaultWarehouse: computed(() => {
      const warehouses = extractWarehouses(store.items());
      return warehouses.find(w => w.isDefault) || warehouses[0] || null;
    }),

    effectiveItemPrices: computed(() => {
      const selectedWhId =
        store.selectedWarehouseId() || resolveSelectedWarehouseId(store.items(), null);
      const items = store.items();
      const priceMap = new Map<number, number>();

      for (const item of items) {
        const rawVar = item.rawVariation as RawVariationWithDiscounts | undefined;
        const rawDiscounts = rawVar?.customerProductDiscounts;
        const activeDiscount = Array.isArray(rawDiscounts)
          ? rawDiscounts.find(
              (d: CustomerProductDiscount) =>
                d.status === 'APPROVED' || d.status === 'PENDING_ADJUSTMENT'
            )
          : rawDiscounts;

        let price =
          activeDiscount &&
          (activeDiscount.status === 'APPROVED' ||
            activeDiscount.status === 'PENDING_ADJUSTMENT') &&
          activeDiscount.price != null
            ? Number(activeDiscount.price)
            : item.price;

        if (!activeDiscount && selectedWhId && rawVar?.prices) {
          const match = rawVar.prices.find(
            p => String(p.warehouseId) === String(selectedWhId)
          );
          if (match && match.price != null) {
            price = Number(match.price);
          }
        }
        priceMap.set(item.id, price);
      }
      return priceMap;
    }),
  })),

  withComputed(store => ({
    warehouseOptions: computed(() => {
      return store.availableWarehouses().map(wh => ({
        label: wh.isDefault ? `${wh.name} (Default)` : wh.name,
        value: wh.id,
        address: wh.address ?? '',
      }));
    }),

    subtotal: computed(() => {
      const priceMap = store.effectiveItemPrices();
      return store
        .items()
        .filter(item => item.selected)
        .reduce((acc, item) => {
          const price = priceMap.get(item.id) ?? item.price;
          return acc + price * item.quantity;
        }, 0);
    }),
    selectedCount: computed(() => store.items().filter(item => item.selected).length),
    totalCount: computed(() => store.items().length),
    isAllSelected: computed(
      () => store.items().length > 0 && store.items().every(item => item.selected)
    ),
    isAnythingUpdating: computed(
      () =>
        (store.updatingItemIds() || []).length > 0 || store.isGlobalUpdating() || store.loading()
    ),
  })),

  withMethods(
    (
      store,
      cartApi = inject(CartApiService),
      messageService = inject(MessageService),
      authService = inject(AuthService)
    ) => {
      return {
        setSelectedWarehouse: (warehouseId: string | null) => {
          patchState(store, { selectedWarehouseId: warehouseId });
        },

        resetForLogout: () => {
          const guestItems = getGuestCart();
          patchState(store, {
            items: guestItems,
            selectedWarehouseId: null,
            updatingItemIds: [],
            isGlobalUpdating: false,
            loading: false,
            error: null,
          });
        },

        ensureDefaultWarehouseSelected: () => {
          const autoId = resolveSelectedWarehouseId(store.items(), store.selectedWarehouseId());
          if (autoId !== store.selectedWarehouseId()) {
            patchState(store, { selectedWarehouseId: autoId });
          }
        },

        loadItems: rxMethod<void>(
          pipe(
            tap(() => {
              if (store.items().length === 0) patchState(store, { loading: true });
            }),
            mergeMap(() => {
              if (!authService.isLoggedIn()) {
                const guestItems = getGuestCart();
                const resolvedWhId = resolveSelectedWarehouseId(
                  guestItems,
                  null
                );
                patchState(store, {
                  items: guestItems,
                  selectedWarehouseId: resolvedWhId,
                  loading: false,
                  error: null,
                });
                return of(null);
              }

              return cartApi.getCartItems().pipe(
                tapResponse({
                  next: items => {
                    const validItems = (Array.isArray(items) ? items : []).filter(isCartItemDto);
                    const uiItems = validItems.map(mapDtoToUi);
                    const resolvedWhId = resolveSelectedWarehouseId(
                      uiItems,
                      store.selectedWarehouseId()
                    );

                    patchState(store, {
                      items: uiItems,
                      selectedWarehouseId: resolvedWhId,
                      loading: false,
                      error: null,
                    });
                  },
                  error: (err: unknown) => {
                    const detail = getErrorMessage(err, 'Unable to load your cart items.');
                    patchState(store, {
                      error: detail,
                      loading: false,
                    });
                    messageService.add({
                      severity: 'error',
                      summary: 'Cart Unavailable',
                      detail,
                    });
                  },
                })
              );
            })
          )
        ),

        addGuestItem: (payload: AddGuestCartItemPayload) => {
          const currentItems = getGuestCart();
          const existing = currentItems.find(i => i.variationId === payload.variationId);

          let updated: CartItem[];
          if (existing) {
            updated = currentItems.map(i =>
              i.variationId === payload.variationId
                ? { ...i, quantity: i.quantity + payload.quantity, selected: true }
                : i
            );
          } else {
            const newItem: CartItem = {
              id: -Date.now(),
              productId: payload.productId || 0,
              categoryId: payload.categoryId || 0,
              variationId: payload.variationId,
              name: payload.name || 'Product',
              price: payload.price || 0,
              quantity: payload.quantity,
              increment: payload.increment || 1,
              imageUrl: payload.imageUrl || '',
              selected: true,
              specs: payload.specs || [],
              measurement: payload.measurement || null,
            };
            updated = [...currentItems, newItem];
          }

          const resolvedWhId = resolveSelectedWarehouseId(updated, store.selectedWarehouseId());
          saveGuestCart(updated);
          patchState(store, {
            items: updated,
            selectedWarehouseId: resolvedWhId,
            loading: false,
            error: null,
          });

          messageService.add({
            severity: 'success',
            summary: existing ? 'Cart Updated' : 'Added to Cart',
            detail: existing
              ? 'The item quantity was updated in your cart.'
              : 'The item was added to your cart.',
            life: 3000,
          });
        },

        buyNowItem: rxMethod<AddCartItemsRequest | AddGuestCartItemPayload>(
          pipe(
            mergeMap(payload => {
              if (!authService.isLoggedIn()) {
                const guestPayload = payload as AddGuestCartItemPayload;
                const currentItems = getGuestCart();
                const existing = currentItems.find(i => i.variationId === guestPayload.variationId);

                let updated = currentItems.map(i => ({ ...i, selected: false }));

                if (existing) {
                  updated = updated.map(i =>
                    i.variationId === guestPayload.variationId
                      ? { ...i, quantity: i.quantity + guestPayload.quantity, selected: true }
                      : i
                  );
                } else {
                  const newItem: CartItem = {
                    id: -Date.now(),
                    productId: guestPayload.productId || 0,
                    categoryId: guestPayload.categoryId || 0,
                    variationId: guestPayload.variationId,
                    name: guestPayload.name || 'Product',
                    price: guestPayload.price || 0,
                    quantity: guestPayload.quantity,
                    increment: guestPayload.increment || 1,
                    imageUrl: guestPayload.imageUrl || '',
                    selected: true,
                    specs: guestPayload.specs || [],
                    measurement: guestPayload.measurement || null,
                  };
                  updated.push(newItem);
                }

                saveGuestCart(updated);
                patchState(store, { items: updated, loading: false, error: null });
                return of(null);
              }

              if (!authService.hasShoppingAccess()) {
                messageService.add({
                  severity: 'warn',
                  summary: 'Access Restrained',
                  detail: 'Non-customer accounts cannot add items to the cart.',
                  life: 3000,
                });
                return of(null);
              }

              patchState(store, { loading: true });

              const itemsToUncheck = store
                .items()
                .filter(item => item.selected && item.variationId !== payload.variationId);

              const processBuyNow = async (): Promise<CartItem[]> => {
                for (const item of itemsToUncheck) {
                  try {
                    await firstValueFrom(cartApi.toggleCheck(item.id));
                  } catch {
                    // Ignore toggle error
                  }
                }

                await firstValueFrom(
                  cartApi.addToCart({
                    variationId: payload.variationId,
                    quantity: payload.quantity,
                  })
                );

                const rawItems = await firstValueFrom(cartApi.getCartItems());
                const validItems = (Array.isArray(rawItems) ? rawItems : []).filter(isCartItemDto);
                let mapped = validItems.map(mapDtoToUi);

                const target = mapped.find(i => i.variationId === payload.variationId);
                if (target && !target.selected) {
                  await firstValueFrom(cartApi.toggleCheck(target.id));
                  const updatedRaw = await firstValueFrom(cartApi.getCartItems());
                  mapped = (Array.isArray(updatedRaw) ? updatedRaw : [])
                    .filter(isCartItemDto)
                    .map(mapDtoToUi);
                }

                return mapped;
              };

              return from(processBuyNow()).pipe(
                tapResponse({
                  next: items => {
                    const mapped = items || [];
                    const resolvedWhId = resolveSelectedWarehouseId(
                      mapped,
                      store.selectedWarehouseId()
                    );
                    patchState(store, {
                      items: mapped,
                      selectedWarehouseId: resolvedWhId,
                      loading: false,
                      error: null,
                    });
                  },
                  error: (err: unknown) => {
                    const detail = getErrorMessage(err, 'Unable to process your Buy Now request.');
                    patchState(store, {
                      error: detail,
                      loading: false,
                    });
                  },
                })
              );
            })
          )
        ),

        addItem: rxMethod<AddCartItemsRequest | AddGuestCartItemPayload>(
          pipe(
            mergeMap(payload => {
              if (!authService.isLoggedIn()) {
                const guestPayload = payload as AddGuestCartItemPayload;
                const currentItems = getGuestCart();
                const existing = currentItems.find(i => i.variationId === guestPayload.variationId);

                let updated: CartItem[];
                if (existing) {
                  updated = currentItems.map(i =>
                    i.variationId === guestPayload.variationId
                      ? { ...i, quantity: i.quantity + guestPayload.quantity, selected: true }
                      : i
                  );
                } else {
                  const newItem: CartItem = {
                    id: -Date.now(),
                    productId: guestPayload.productId || 0,
                    categoryId: guestPayload.categoryId || 0,
                    variationId: guestPayload.variationId,
                    name: guestPayload.name || 'Product',
                    price: guestPayload.price || 0,
                    quantity: guestPayload.quantity,
                    increment: guestPayload.increment || 1,
                    imageUrl: guestPayload.imageUrl || '',
                    selected: true,
                    specs: guestPayload.specs || [],
                  };
                  updated = [...currentItems, newItem];
                }

                const resolvedWhId = resolveSelectedWarehouseId(
                  updated,
                  store.selectedWarehouseId()
                );
                saveGuestCart(updated);
                patchState(store, {
                  items: updated,
                  selectedWarehouseId: resolvedWhId,
                  loading: false,
                  error: null,
                });

                messageService.add({
                  severity: 'success',
                  summary: existing ? 'Cart Updated' : 'Added to Cart',
                  detail: existing
                    ? 'The item quantity was updated in your cart.'
                    : 'The item was added to your cart.',
                  life: 3000,
                });
                return of(null);
              }

              if (!authService.hasShoppingAccess()) {
                messageService.add({
                  severity: 'warn',
                  summary: 'Access Restrained',
                  detail: 'Non-customer accounts cannot add items to the cart.',
                  life: 3000,
                });
                return of(null);
              }

              patchState(store, { loading: true });
              const existingItem = store
                .items()
                .find(item => item.variationId === payload.variationId);

              return cartApi
                .addToCart({
                  variationId: payload.variationId,
                  quantity: payload.quantity,
                })
                .pipe(
                mergeMap(() => cartApi.getCartItems()),
                map(items => ({
                  existingItem,
                  items: (Array.isArray(items) ? items : []).filter(isCartItemDto),
                })),
                tapResponse({
                  next: ({ existingItem, items }) => {
                    const uiItems = items.map(mapDtoToUi);
                    const resolvedWhId = resolveSelectedWarehouseId(
                      uiItems,
                      store.selectedWarehouseId()
                    );
                    patchState(store, {
                      items: uiItems,
                      selectedWarehouseId: resolvedWhId,
                      loading: false,
                      error: null,
                    });

                    messageService.add({
                      severity: 'success',
                      summary: existingItem ? 'Cart Updated' : 'Added to Cart',
                      detail: existingItem
                        ? 'The item quantity was updated in your cart.'
                        : 'The item was added to your cart.',
                      life: 3000,
                    });
                  },
                  error: (err: unknown) => {
                    const detail = getErrorMessage(err, 'Unable to add the item to your cart.');
                    patchState(store, {
                      error: detail,
                      loading: false,
                    });
                    messageService.add({
                      severity: 'error',
                      summary: 'Add to Cart Failed',
                      detail,
                    });
                  },
                })
              );
            })
          )
        ),

        increment: (id: number) => {
          if (!authService.isLoggedIn()) {
            const currentItems = getGuestCart();
            const target = currentItems.find(i => i.id === id);
            const step = target?.increment ?? 1;
            const updated = currentItems.map(i =>
              i.id === id ? { ...i, quantity: i.quantity + step } : i
            );
            saveGuestCart(updated);
            patchState(store, { items: updated });
            return;
          }

          const currentItem = store.items().find(item => item.id === id);
          const step = currentItem?.increment ?? 1;
          patchState(store, state => ({ updatingItemIds: [...state.updatingItemIds, id] }));
          cartApi.increment(id).subscribe({
            next: () => {
              patchState(store, state => ({
                items: state.items.map(item =>
                  item.id === id ? { ...item, quantity: item.quantity + step } : item
                ),
                updatingItemIds: state.updatingItemIds.filter(itemId => itemId !== id),
                error: null,
              }));
            },
            error: err => {
              const detail = getErrorMessage(err, 'Unable to update the item quantity.');
              patchState(store, state => ({
                error: detail,
                updatingItemIds: state.updatingItemIds.filter(itemId => itemId !== id),
              }));
              messageService.add({
                severity: 'error',
                summary: 'Cart Update Failed',
                detail,
              });
            },
          });
        },

        decrement: (id: number) => {
          if (!authService.isLoggedIn()) {
            const currentItems = getGuestCart();
            const target = currentItems.find(i => i.id === id);
            const step = target?.increment ?? 1;
            let updated: CartItem[];

            if (target && target.quantity > step) {
              updated = currentItems.map(i =>
                i.id === id ? { ...i, quantity: i.quantity - step } : i
              );
            } else {
              updated = currentItems.filter(i => i.id !== id);
            }
            saveGuestCart(updated);
            patchState(store, { items: updated });
            return;
          }

          const currentItem = store.items().find(item => item.id === id);
          const step = currentItem?.increment ?? 1;
          patchState(store, state => ({ updatingItemIds: [...state.updatingItemIds, id] }));
          cartApi.decrement(id).subscribe({
            next: () => {
              patchState(store, state => {
                const item = state.items.find(i => i.id === id);
                if (item && item.quantity > step) {
                  return {
                    items: state.items.map(i =>
                      i.id === id ? { ...i, quantity: i.quantity - step } : i
                    ),
                    updatingItemIds: state.updatingItemIds.filter(itemId => itemId !== id),
                    error: null,
                  };
                } else {
                  return {
                    items: state.items.filter(i => i.id !== id),
                    updatingItemIds: state.updatingItemIds.filter(itemId => itemId !== id),
                    error: null,
                  };
                }
              });
            },
            error: err => {
              const detail = getErrorMessage(err, 'Unable to update the item quantity.');
              patchState(store, state => ({
                error: detail,
                updatingItemIds: state.updatingItemIds.filter(itemId => itemId !== id),
              }));
              messageService.add({
                severity: 'error',
                summary: 'Cart Update Failed',
                detail,
              });
            },
          });
        },

        updateQuantity: (id: number, quantity: number) => {
          const itemName = store.items().find(item => item.id === id)?.name || 'The item';

          if (!authService.isLoggedIn()) {
            const currentItems = getGuestCart();
            const updated = currentItems.map(i => (i.id === id ? { ...i, quantity } : i));
            saveGuestCart(updated);
            patchState(store, { items: updated });
            messageService.add({
              severity: 'success',
              summary: 'Cart Updated',
              detail: `${itemName} quantity is now ${quantity}.`,
              life: 2500,
            });
            return;
          }

          patchState(store, state => ({ updatingItemIds: [...state.updatingItemIds, id] }));
          cartApi.updateQuantity(id, quantity).subscribe({
            next: () => {
              patchState(store, state => ({
                items: state.items.map(item => (item.id === id ? { ...item, quantity } : item)),
                updatingItemIds: state.updatingItemIds.filter(itemId => itemId !== id),
                error: null,
              }));
              messageService.add({
                severity: 'success',
                summary: 'Cart Updated',
                detail: `${itemName} quantity is now ${quantity}.`,
                life: 2500,
              });
            },
            error: err => {
              const detail = getErrorMessage(err, 'Unable to update the item quantity.');
              patchState(store, state => ({
                error: detail,
                updatingItemIds: state.updatingItemIds.filter(itemId => itemId !== id),
              }));
              messageService.add({
                severity: 'error',
                summary: 'Cart Update Failed',
                detail,
              });
            },
          });
        },

        toggleCheck: (id: number) => {

          if (!authService.isLoggedIn()) {
            const currentItems = getGuestCart();
            let checked = false;
            const updated = currentItems.map(i => {
              if (i.id === id) {
                checked = !i.selected;
                return { ...i, selected: checked };
              }
              return i;
            });
            saveGuestCart(updated);
            patchState(store, { items: updated });
            return;
          }

          patchState(store, state => ({ updatingItemIds: [...state.updatingItemIds, id] }));
          cartApi.toggleCheck(id).subscribe({
            next: checked => {
              patchState(store, state => ({
                items: state.items.map(item =>
                  item.id === id ? { ...item, selected: checked } : item
                ),
                updatingItemIds: state.updatingItemIds.filter(itemId => itemId !== id),
                error: null,
              }));
            },
            error: err => {
              const detail = getErrorMessage(err, 'Unable to update the item selection.');
              patchState(store, state => ({
                error: detail,
                updatingItemIds: state.updatingItemIds.filter(itemId => itemId !== id),
              }));
              messageService.add({
                severity: 'error',
                summary: 'Selection Update Failed',
                detail,
              });
            },
          });
        },

        removeItem: (id: number) => {
          const itemName = store.items().find(item => item.id === id)?.name || 'The item';

          if (!authService.isLoggedIn()) {
            const currentItems = getGuestCart();
            const updated = currentItems.filter(i => i.id !== id);
            saveGuestCart(updated);
            patchState(store, { items: updated });
            messageService.add({
              severity: 'success',
              summary: 'Item Removed',
              detail: `${itemName} was removed from your cart.`,
              life: 2500,
            });
            return;
          }

          patchState(store, state => ({ updatingItemIds: [...state.updatingItemIds, id] }));
          cartApi.removeItem(id).subscribe({
            next: () => {
              patchState(store, state => ({
                items: state.items.filter(item => item.id !== id),
                updatingItemIds: state.updatingItemIds.filter(itemId => itemId !== id),
                error: null,
              }));
              messageService.add({
                severity: 'success',
                summary: 'Item Removed',
                detail: `${itemName} was removed from your cart.`,
                life: 2500,
              });
            },
            error: err => {
              const detail = getErrorMessage(err, 'Unable to remove the item from your cart.');
              patchState(store, state => ({
                error: detail,
                updatingItemIds: state.updatingItemIds.filter(itemId => itemId !== id),
              }));
              messageService.add({
                severity: 'error',
                summary: 'Remove Failed',
                detail,
              });
            },
          });
        },

        toggleAll: () => {
          const targetStatus = !store.isAllSelected();

          if (!authService.isLoggedIn()) {
            const currentItems = getGuestCart();
            const updated = currentItems.map(i => ({ ...i, selected: targetStatus }));
            saveGuestCart(updated);
            patchState(store, { items: updated });
            return;
          }

          const itemsToToggle = store.items().filter(item => item.selected !== targetStatus);
          if (itemsToToggle.length === 0) return;

          patchState(store, { isGlobalUpdating: true });
          const requests = itemsToToggle.map(item => cartApi.toggleCheck(item.id));
          forkJoin(requests).subscribe({
            next: () => {
              patchState(store, state => ({
                items: state.items.map(item => ({ ...item, selected: targetStatus })),
                isGlobalUpdating: false,
                error: null,
              }));
            },
            error: err => {
              const detail = getErrorMessage(err, 'Unable to update your cart selection.');
              patchState(store, { error: detail, isGlobalUpdating: false });
              messageService.add({
                severity: 'error',
                summary: 'Selection Update Failed',
                detail,
              });
            },
          });
        },

        deleteSelected: () => {
          if (!authService.isLoggedIn()) {
            const currentItems = getGuestCart();
            const selectedItems = currentItems.filter(i => i.selected);
            if (selectedItems.length === 0) return;
            const updated = currentItems.filter(i => !i.selected);
            saveGuestCart(updated);
            patchState(store, { items: updated });
            messageService.add({
              severity: 'success',
              summary: 'Items Removed',
              detail: `${selectedItems.length} item${selectedItems.length === 1 ? '' : 's'} removed from your cart.`,
              life: 2500,
            });
            return;
          }

          const selectedItems = store.items().filter(item => item.selected);
          if (selectedItems.length === 0) return;

          patchState(store, { isGlobalUpdating: true });
          const requests = selectedItems.map(item => cartApi.removeItem(item.id));
          forkJoin(requests).subscribe({
            next: () => {
              patchState(store, state => ({
                items: state.items.filter(item => !item.selected),
                isGlobalUpdating: false,
                error: null,
              }));
              messageService.add({
                severity: 'success',
                summary: 'Items Removed',
                detail: `${selectedItems.length} item${selectedItems.length === 1 ? '' : 's'} removed from your cart.`,
                life: 2500,
              });
            },
            error: err => {
              const detail = getErrorMessage(err, 'Unable to remove the selected cart items.');
              patchState(store, { error: detail, isGlobalUpdating: false });
              messageService.add({
                severity: 'error',
                summary: 'Remove Failed',
                detail,
              });
            },
          });
        },
      };
    }
  ),
  withHooks({
    onInit(store, authService = inject(AuthService)) {
      store.loadItems();
      authService.authEvents.subscribe(event => {
        if (event.type === AuthEventType.LOGOUT) {
          store.resetForLogout();
        } else if (
          event.type === AuthEventType.LOGIN ||
          event.type === AuthEventType.REGISTER ||
          event.type === AuthEventType.CHECK_AUTH
        ) {
          store.loadItems();
        }
      });
    },
  })
);
