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
import { forkJoin, map, mergeMap, of, pipe, tap } from 'rxjs';
import { CartApiService } from '../services/cart-api';
import { CartItem as CartItemDto } from '@pentacore/models';
import { AddCartItemsRequest } from '@pentacore/validators';
import { AuthService, AuthEventType } from '../../../core/services/auth-service';
import { MessageService } from 'primeng/api';
import { getImageUrl } from '../../../core/services/get-image-url';

export interface CartItem {
  id: number;
  productId: number;
  categoryId: number;
  variationId: number;
  name: string;
  price: number;
  quantity: number;
  increment: number;
  imageUrl: string;
  selected: boolean;
  specs: { label: string; value: string }[];
}

export interface CartState {
  items: CartItem[];
  updatingItemIds: number[];
  isGlobalUpdating: boolean;
  loading: boolean;
  error: string | null;
}

const initialState: CartState = {
  items: [],
  updatingItemIds: [],
  isGlobalUpdating: false,
  loading: false,
  error: null,
};

function mapDtoToUi(dto: CartItemDto): CartItem {
  return {
    id: dto.id,
    productId: dto.variation?.productId || 0,
    categoryId: dto.variation?.product?.categoryId || 0,
    variationId: dto.variationId,
    name: dto.variation?.product?.name || dto.variation?.name || 'Unknown Product',
    price: dto.variation?.price || 0,
    quantity: dto.quantity,
    increment: dto.variation?.product?.increment ?? 1,
    imageUrl: getImageUrl(dto.variation?.image?.imageUrl),
    selected: dto.checked,
    specs:
      dto.variation?.attributeValues?.map(
        (av: { attribute: { name?: string } | null; value: string }) => ({
          label: av.attribute?.name || 'Attribute',
          value: av.value,
        })
      ) || [],
  };
}

function isCartItemDto(value: unknown): value is CartItemDto {
  return typeof value === 'object' && value !== null && 'id' in value;
}

function getErrorMessage(error: unknown, fallback: string): string {
  const source = error as { error?: { message?: string }; message?: string };
  return source.error?.message || source.message || fallback;
}

export const CartStore = signalStore(
  { providedIn: 'root' },
  withState<CartState>(initialState),

  withComputed(store => ({
    subtotal: computed(() =>
      store
        .items()
        .filter(item => item.selected)
        .reduce((acc, item) => acc + item.price * item.quantity, 0)
    ),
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
        loadItems: rxMethod<void>(
          pipe(
            tap(() => {
              if (store.items().length === 0) patchState(store, { loading: true });
            }),
            mergeMap(() =>
              cartApi.getCartItems().pipe(
                tapResponse({
                  next: items => {
                    const validItems = (Array.isArray(items) ? items : []).filter(isCartItemDto);
                    patchState(store, {
                      items: validItems.map(mapDtoToUi),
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
              )
            )
          )
        ),

        addItem: rxMethod<AddCartItemsRequest>(
          pipe(
            mergeMap(payload => {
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

              return cartApi.addToCart(payload).pipe(
                mergeMap(() => cartApi.getCartItems()),
                map(items => ({
                  existingItem,
                  items: (Array.isArray(items) ? items : []).filter(isCartItemDto),
                })),
                tapResponse({
                  next: ({ existingItem, items }) => {
                    patchState(store, {
                      items: items.map(mapDtoToUi),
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
          const itemName = store.items().find(item => item.id === id)?.name || 'The item';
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
              messageService.add({
                severity: 'info',
                summary: 'Selection Updated',
                detail: checked
                  ? `${itemName} was selected for checkout.`
                  : `${itemName} was removed from checkout selection.`,
                life: 2000,
              });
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
              messageService.add({
                severity: 'info',
                summary: 'Selection Updated',
                detail: targetStatus
                  ? 'All cart items were selected for checkout.'
                  : 'All cart items were cleared from checkout selection.',
                life: 2000,
              });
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
      authService.authEvents.subscribe(event => {
        if (
          event.type === AuthEventType.LOGIN ||
          event.type === AuthEventType.REGISTER ||
          (event.type === AuthEventType.CHECK_AUTH && authService.isLoggedIn())
        ) {
          store.loadItems();
        }
      });
    },
  })
);
