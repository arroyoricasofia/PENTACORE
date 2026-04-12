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
import { pipe, switchMap, tap } from 'rxjs';
import { CheckoutApi } from '../services/checkout-api';
import { UserApi } from '../../user/services/user-api/user-api';
import { Address, CustomerProfile, DeliveryMethod, PaymentMethod, Variation, Warehouse } from '@pentacore/models';
import { CustomerOrderCreateRequest } from '@pentacore/validators';
import { Router } from '@angular/router';
import { AuthService, AuthEventType } from '../../../core/services/auth-service';

export interface CheckoutState {
  shippingAddress: Address | null;
  billingAddress: Address | null;
  fulfillmentMethod: DeliveryMethod;
  paymentMethod: PaymentMethod | null;
  selectedWarehouse: Warehouse | null;
  addresses: Address[];
  variationStocks: Variation[];
  pickupAvailability: { warehouse: Warehouse; status: 'FULL' | 'PARTIAL' | 'NONE' }[];
  customerProfile: CustomerProfile | null;
  cartItems: { variationId: number; quantity: number }[];
  isLoadingAddresses: boolean;
  isLoadingStocks: boolean;
  isLoadingPickupAvailability: boolean;
  isSubmitting: boolean;
  error: string | null;
}

const initialState: CheckoutState = {
  shippingAddress: null,
  billingAddress: null,
  fulfillmentMethod: DeliveryMethod.DELIVERY,
  paymentMethod: null,
  selectedWarehouse: null,
  addresses: [],
  variationStocks: [],
  pickupAvailability: [],
  customerProfile: null,
  cartItems: [],
  isLoadingAddresses: false,
  isLoadingStocks: false,
  isLoadingPickupAvailability: false,
  isSubmitting: false,
  error: null,
};

export const CheckoutStore = signalStore(
  { providedIn: 'root' },
  withState<CheckoutState>(initialState),
  withComputed((store) => ({
    isLoading: computed(() =>
        store.isLoadingAddresses() || store.isLoadingStocks() || store.isLoadingPickupAvailability()
    ),
    allActiveWarehouses: computed(() => {
        if (store.pickupAvailability().length > 0) {
            return store.pickupAvailability().map(p => p.warehouse);
        }

      const stocks = store.variationStocks() || [];
      const warehouseMap = new Map<string, Warehouse>();
      stocks.forEach(v => {
        v.stocks?.forEach(s => {
          if (s.warehouse && s.warehouse.isActive) {
            warehouseMap.set(s.warehouse.id, s.warehouse);
          }
        });
      });
      return Array.from(warehouseMap.values());
    }),
    
    suggestedWarehouse: computed(() => {
        const variations = store.variationStocks() || [];
        if (variations.length === 0) return null;

        const warehouseStockTotals = new Map<string, { warehouse: Warehouse, total: number }>();

        variations.forEach(v => {
            v.stocks?.forEach(s => {
                if (s.warehouse && s.warehouse.isActive) {
                    const current = warehouseStockTotals.get(s.warehouse.id) || { warehouse: s.warehouse, total: 0 };
                    current.total += s.good;
                    warehouseStockTotals.set(s.warehouse.id, current);
                }
            });
        });

        const sorted = Array.from(warehouseStockTotals.values())
            .sort((a, b) => b.total - a.total);


        return sorted.length > 0 ? sorted[0].warehouse : null;
    }),

    warehousesWithStockStatus: computed(() => {
        const pickupAvailability = store.pickupAvailability();
        
        return pickupAvailability.map(p => ({
            warehouse: p.warehouse,
            isFullyStocked: p.status === 'FULL',
            hasAnyStock: p.status !== 'NONE'
        }));
    })
  })),
  withMethods((store, checkoutApi = inject(CheckoutApi), userApi = inject(UserApi), router = inject(Router)) => ({
    loadAddresses: rxMethod<string>(
      pipe(
        tap(() => patchState(store, { isLoadingAddresses: true })),
        switchMap((userId) =>
          userApi.getAddresses(userId).pipe(
            tapResponse({
              next: (res) => patchState(store, { addresses: res || [], isLoadingAddresses: false }),
              error: (err: unknown) => patchState(store, { error: (err as Error).message, isLoadingAddresses: false }),
            })
          )
        )
      )
    ),
    loadCustomerProfile: rxMethod<string>(
      pipe(
        switchMap((userId) =>
          userApi.getCustomer(userId).pipe(
            tapResponse({
              next: (res) => {
                const source = (res.data || res) as unknown as Record<string, unknown>;
                const rawProfile = source['customerProfile'] as Record<string, unknown> | undefined;
                
                if (!rawProfile) return;

                const profile: CustomerProfile = {
                    id: Number(rawProfile['id']) || 0,
                    userId: String(rawProfile['userId'] || rawProfile['user_id'] || ''),
                    xenditCustomerId: (rawProfile['xenditCustomerId'] || rawProfile['xendit_customer_id'] || null) as string | null,
                    companyName: (rawProfile['companyName'] || rawProfile['company_name'] || null) as string | null,
                    defaultDeliveryMethod: (rawProfile['defaultDeliveryMethod'] || rawProfile['default_delivery_method'] || null) as DeliveryMethod | null,
                    defaultPaymentMethod: (rawProfile['defaultPaymentMethod'] || rawProfile['default_payment_method'] || null) as PaymentMethod | null,
                    defaultShippingAddressId: (rawProfile['defaultShippingAddressId'] || rawProfile['default_shipping_address_id'] || null) as string | null,
                    defaultBillingAddressId: (rawProfile['defaultBillingAddressId'] || rawProfile['default_billing_address_id'] || null) as string | null,
                    walletBalance: Number(rawProfile['walletBalance'] || rawProfile['wallet_balance'] || 0),
                    shippingAddress: (rawProfile['shippingAddress'] || rawProfile['shipping_address'] || null) as Address | null,
                    billingAddress: (rawProfile['billingAddress'] || rawProfile['billing_address'] || null) as Address | null,
                    createdAt: (rawProfile['createdAt'] || rawProfile['created_at'] || null) as string | null,
                    updatedAt: (rawProfile['updatedAt'] || rawProfile['updated_at'] || null) as string | null,
                };
                
                patchState(store, { customerProfile: profile });
              },
              error: (err: unknown) => {
                patchState(store, { error: (err as Error).message });
              },
            })
          )
        )
      )
    ),
    loadVariationStocks: rxMethod<number[]>(
      pipe(
        tap(() => patchState(store, { isLoadingStocks: true })),
        switchMap((ids) =>
          checkoutApi.getVariationStocks(ids).pipe(
            tapResponse({
              next: (res) => patchState(store, { variationStocks: res || [], isLoadingStocks: false }),
              error: (err: unknown) => patchState(store, { error: (err as Error).message, isLoadingStocks: false }),
            })
          )
        )
      )
    ),
    loadPickupAvailability: rxMethod<{ variationId: number, quantity: number }[]>(
      pipe(
        tap(() => patchState(store, { pickupAvailability: [], isLoadingPickupAvailability: true })),
        switchMap((req) =>
          checkoutApi.getPickupAvailability(req).pipe(
            tapResponse({
              next: (res) => patchState(store, { pickupAvailability: res || [], isLoadingPickupAvailability: false }),
              error: (err: unknown) => patchState(store, { error: (err as Error).message, isLoadingPickupAvailability: false }),
            })
          )
        )
      )
    ),
    setFulfillmentMethod: (method: DeliveryMethod) => {
        patchState(store, { fulfillmentMethod: method });
        if (method === DeliveryMethod.DELIVERY) {
            patchState(store, { selectedWarehouse: store.suggestedWarehouse() });
        }
    },
    setShippingAddress: (address: Address) => patchState(store, { shippingAddress: address }),
    setBillingAddress: (address: Address | null) => patchState(store, { billingAddress: address }),
    setPaymentMethod: (method: PaymentMethod | null) => patchState(store, { paymentMethod: method }),
    setSelectedWarehouse: (warehouse: Warehouse | null) => patchState(store, { selectedWarehouse: warehouse }),
    setCartItems: (items: { variationId: number, quantity: number }[]) => patchState(store, { cartItems: items }),
    
    placeOrder: rxMethod<CustomerOrderCreateRequest>(
        pipe(
            tap(() => patchState(store, { isSubmitting: true, error: null })),
            switchMap((payload) => 
                checkoutApi.createOrder(payload).pipe(
                    tapResponse({
                        next: () => {
                            patchState(store, { isSubmitting: false });
                            router.navigate(['/account/orders']);
                        },
                        error: (err: unknown) => patchState(store, { error: (err as Error).message, isSubmitting: false })
                    })
                )
            )
        )
    ),
    reset: () => patchState(store, initialState)
  })),
  withHooks({
    onInit(store, authService = inject(AuthService)) {
      authService.authEvents.subscribe((event) => {
        if (
          event.type === AuthEventType.LOGOUT ||
          event.type === AuthEventType.LOGIN ||
          event.type === AuthEventType.REGISTER
        ) {
          store.reset();
        }
      });
    },
  })
);
