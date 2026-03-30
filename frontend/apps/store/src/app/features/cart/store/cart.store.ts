import { computed, inject } from '@angular/core';
import {
  patchState,
  signalStore,
  withComputed,
  withMethods,
  withState,
} from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { tapResponse } from '@ngrx/operators';
import { forkJoin, pipe, mergeMap, tap, delay } from 'rxjs';
import { CartApiService } from '../services/cart-api';
import { CartItem as CartItemDto } from '@pentacore/models';
import { AddCartItemsRequest } from '@pentacore/validators';

export interface CartItem {
  id: number;
  name: string;
  price: number;
  quantity: number;
  imageUrl: string;
  selected: boolean;
  specs: { label: string; value: string }[];
}

export interface CartState {
  items: CartItem[];
  loading: boolean;
  error: string | null;
}

const initialState: CartState = {
  items: [],
  loading: true,
  error: null,
};

function mapDtoToUi(dto: CartItemDto): CartItem {
  return {
    id: dto.id,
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
  })),

  withMethods((store, cartApi = inject(CartApiService)) => {
    return {
      loadItems: rxMethod<void>(
        pipe(
          tap(() => patchState(store, { loading: true })),
          delay(800),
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
        cartApi.increment(id).subscribe(() => {
          patchState(store, (state) => ({
            items: state.items.map(item =>
              item.id === id ? { ...item, quantity: item.quantity + 1 } : item
            ),
          }));
        });
      },

      decrement: (id: number) => {
        cartApi.decrement(id).subscribe(() => {
          patchState(store, (state) => {
            const item = state.items.find(i => i.id === id);
            if (item && item.quantity > 1) {
              return {
                items: state.items.map(i =>
                  i.id === id ? { ...i, quantity: i.quantity - 1 } : i
                ),
              };
            } else {
              return {
                items: state.items.filter(i => i.id !== id),
              };
            }
          });
        });
      },

      toggleCheck: (id: number) => {
        cartApi.toggleCheck(id).subscribe((checked) => {
          patchState(store, (state) => ({
            items: state.items.map(item =>
              item.id === id ? { ...item, selected: checked } : item
            ),
          }));
        });
      },

      removeItem: (id: number) => {
        cartApi.removeItem(id).subscribe(() => {
          patchState(store, (state) => ({
            items: state.items.filter(item => item.id !== id),
          }));
        });
      },

      toggleAll: () => {
        const targetStatus = !store.isAllSelected();
        const itemsToToggle = store.items().filter(item => item.selected !== targetStatus);

        if (itemsToToggle.length === 0) return;

        const requests = itemsToToggle.map(item => cartApi.toggleCheck(item.id));
        forkJoin(requests).subscribe(() => {
          patchState(store, (state) => ({
            items: state.items.map(item => ({ ...item, selected: targetStatus })),
          }));
        });
      },

      deleteSelected: () => {
        const selectedItems = store.items().filter(item => item.selected);
        if (selectedItems.length === 0) return;

        const requests = selectedItems.map(item => cartApi.removeItem(item.id));
        forkJoin(requests).subscribe(() => {
          patchState(store, (state) => ({
            items: state.items.filter(item => !item.selected),
          }));
        });
      },
    };
  })
);
