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
import { forkJoin, pipe, mergeMap, tap } from 'rxjs';
import { CartApiService } from '../services/cart-api';
import { CartItem as CartItemDto } from '@pentacore/models';
import { AddCartItemsRequest } from '@pentacore/validators';
import { AuthService, AuthEventType } from '../../../core/services/auth-service';

export interface CartItem {
  id: number;
  productId: number;
  categoryId: number;
  variationId: number;
  name: string;
  price: number;
  quantity: number;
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
    imageUrl: dto.variation?.image?.imageUrl || 'assets/images/placeholder.jpg',
    selected: dto.checked,
    specs:
      dto.variation?.attributeValues?.map((av: { attribute: { name?: string } | null; value: string }) => ({
        label: av.attribute?.name || 'Attribute',
        value: av.value,
      })) || [],
  };
}

export const CartStore = signalStore(
  { providedIn: 'root' },
  withState<CartState>(initialState),

  withComputed((store) => ({
    subtotal: computed(() =>
      store.items().filter(item => item.selected)
        .reduce((acc, item) => acc + item.price * item.quantity, 0)
    ),
    selectedCount: computed(() => store.items().filter(item => item.selected).length),
    totalCount: computed(() => store.items().length),
    isAllSelected: computed(() =>
      store.items().length > 0 && store.items().every(item => item.selected)
    ),
    isAnythingUpdating: computed(() => (store.updatingItemIds() || []).length > 0 || store.isGlobalUpdating() || store.loading()),
  })),

  withMethods((store, cartApi = inject(CartApiService)) => {
    return {
      loadItems: rxMethod<void>(
        pipe(
          tap(() => {
            if (store.items().length === 0) patchState(store, { loading: true });
          }),
          mergeMap(() =>
            cartApi.getCartItems().pipe(
              tapResponse({
                next: (items) =>
                  patchState(store, {
                    items: items.map(mapDtoToUi),
                    loading: false,
                  }),
                error: (err: unknown) =>
                  patchState(store, { error: (err as Error).message || 'Unknown error', loading: false }),
              })
            )
          )
        )
      ),

      addItem: rxMethod<AddCartItemsRequest>(
        pipe(
          tap(() => patchState(store, { loading: true })),
          mergeMap((payload) =>
            cartApi.addToCart(payload).pipe(
              tapResponse({
                next: (newDto) => {
                  const newItem = mapDtoToUi(newDto);
                  patchState(store, (state) => {
                    const existingIndex = state.items.findIndex(i => i.id === newItem.id);
                    if (existingIndex > -1) {
                      const newItems = [...state.items];
                      newItems[existingIndex] = newItem;
                      return { items: newItems, loading: false };
                    } else {
                      return { items: [...state.items, newItem], loading: false };
                    }
                  });
                },
                error: (err: unknown) => patchState(store, { error: (err as Error).message || 'Unknown error', loading: false }),
              })
            )
          )
        )
      ),

      increment: (id: number) => {
        patchState(store, (state) => ({ updatingItemIds: [...state.updatingItemIds, id] }));
        cartApi.increment(id).subscribe({
          next: () => {
            patchState(store, (state) => ({
              items: state.items.map(item =>
                item.id === id ? { ...item, quantity: item.quantity + 1 } : item
              ),
              updatingItemIds: state.updatingItemIds.filter(itemId => itemId !== id),
            }));
          },
          error: (err) => patchState(store, (state) => ({ 
              error: err.message, 
              updatingItemIds: state.updatingItemIds.filter(itemId => itemId !== id) 
          }))
        });
      },

      decrement: (id: number) => {
        patchState(store, (state) => ({ updatingItemIds: [...state.updatingItemIds, id] }));
        cartApi.decrement(id).subscribe({
          next: () => {
            patchState(store, (state) => {
              const item = state.items.find(i => i.id === id);
              if (item && item.quantity > 1) {
                return {
                  items: state.items.map(i =>
                    i.id === id ? { ...i, quantity: i.quantity - 1 } : i
                  ),
                  updatingItemIds: state.updatingItemIds.filter(itemId => itemId !== id),
                };
              } else {
                return {
                  items: state.items.filter(i => i.id !== id),
                  updatingItemIds: state.updatingItemIds.filter(itemId => itemId !== id),
                };
              }
            });
          },
          error: (err) => patchState(store, (state) => ({ 
              error: err.message, 
              updatingItemIds: state.updatingItemIds.filter(itemId => itemId !== id)
          }))
        });
      },

      updateQuantity: (id: number, quantity: number) => {
        patchState(store, (state) => ({ updatingItemIds: [...state.updatingItemIds, id] }));
        cartApi.updateQuantity(id, quantity).subscribe({
          next: () => {
            patchState(store, (state) => ({
              items: state.items.map(item =>
                item.id === id ? { ...item, quantity } : item
              ),
              updatingItemIds: state.updatingItemIds.filter(itemId => itemId !== id),
            }));
          },
          error: (err) => patchState(store, (state) => ({ 
              error: err.message, 
              updatingItemIds: state.updatingItemIds.filter(itemId => itemId !== id)
          }))
        });
      },

      toggleCheck: (id: number) => {
        patchState(store, (state) => ({ updatingItemIds: [...state.updatingItemIds, id] }));
        cartApi.toggleCheck(id).subscribe({
          next: (checked) => {
            patchState(store, (state) => ({
              items: state.items.map(item =>
                item.id === id ? { ...item, selected: checked } : item
              ),
              updatingItemIds: state.updatingItemIds.filter(itemId => itemId !== id),
            }));
          },
          error: (err) => patchState(store, (state) => ({ 
              error: err.message, 
              updatingItemIds: state.updatingItemIds.filter(itemId => itemId !== id)
          }))
        });
      },

      removeItem: (id: number) => {
        patchState(store, (state) => ({ updatingItemIds: [...state.updatingItemIds, id] }));
        cartApi.removeItem(id).subscribe({
          next: () => {
            patchState(store, (state) => ({
              items: state.items.filter(item => item.id !== id),
              updatingItemIds: state.updatingItemIds.filter(itemId => itemId !== id),
            }));
          },
          error: (err) => patchState(store, (state) => ({ 
              error: err.message, 
              updatingItemIds: state.updatingItemIds.filter(itemId => itemId !== id)
          }))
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
            patchState(store, (state) => ({
              items: state.items.map(item => ({ ...item, selected: targetStatus })),
              isGlobalUpdating: false
            }));
          },
          error: (err) => patchState(store, { error: err.message, isGlobalUpdating: false })
        });
      },

      deleteSelected: () => {
        const selectedItems = store.items().filter(item => item.selected);
        if (selectedItems.length === 0) return;

        patchState(store, { isGlobalUpdating: true });
        const requests = selectedItems.map(item => cartApi.removeItem(item.id));
        forkJoin(requests).subscribe({
          next: () => {
            patchState(store, (state) => ({
              items: state.items.filter(item => !item.selected),
              isGlobalUpdating: false
            }));
          },
          error: (err) => patchState(store, { error: err.message, isGlobalUpdating: false })
        });
      },
    };
  }),
  withHooks({
    onInit(store, authService = inject(AuthService)) {
      authService.authEvents.subscribe((event) => {
        if (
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
