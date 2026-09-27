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
import { forkJoin, map, of, pipe, switchMap, tap } from 'rxjs';
import {
  CheckoutApi,
  type CustomerOrderResponse,
  type PickupAvailabilityResult,
} from '../services/checkout-api';
import { UserApi } from '../../user/services/user-api/user-api';
import { CartStore } from '../../cart/store/cart.store';
import {
  Address,
  CustomerCouponWithDetails,
  CustomerProfile,
  DeliveryMethod,
  PaymentMethod,
  Variation,
  Warehouse,
  WarehouseAvailabilityStatus,
  ShippingFeeCalculationResult,
} from '@pentacore/models';
import { CustomerOrderCreateRequest } from '@pentacore/validators';
import { Router } from '@angular/router';
import { AuthService, AuthEventType } from '../../../core/services/auth-service';
import { MessageService } from 'primeng/api';

export interface CheckoutState {
  shippingAddress: Address | null;
  billingAddress: Address | null;
  fulfillmentMethod: DeliveryMethod;
  paymentMethod: PaymentMethod | null;
  selectedWarehouse: Warehouse | null;
  addresses: Address[];
  variationStocks: Variation[];
  pickupAvailability: PickupAvailabilityResult[];
  customerProfile: CustomerProfile | null;
  cartItems: { variationId: number; quantity: number }[];
  shippingFee: number;
  shippingFeeDetails: ShippingFeeCalculationResult | null;
  isLoadingShippingFee: boolean;
  isLoadingAddresses: boolean;
  isLoadingStocks: boolean;
  isLoadingPickupAvailability: boolean;
  isLoadingCoupons: boolean;
  fulfillmentMethodLocked: boolean;
  isSavingAddress: boolean;
  isSettingDefaultAddress: boolean;
  isSubmitting: boolean;
  activeCoupons: CustomerCouponWithDetails[];
  availableCoupons: CustomerCouponWithDetails[];
  isLoadingAvailableCoupons: boolean;
  isClaimingCoupon: boolean;
  selectedCustomerCouponId: number | null;
  userContactNo: string | null;
  error: string | null;
}

const mapCustomerProfile = (input: unknown): CustomerProfile | null => {
  const source = input as Record<string, unknown>;
  const rawProfile =
    (source['customerProfile'] as Record<string, unknown> | undefined) ??
    (source['customer_profile'] as Record<string, unknown> | undefined) ??
    (source['data'] as Record<string, unknown> | undefined) ??
    source;

  if (!rawProfile || typeof rawProfile !== 'object') {
    return null;
  }

  return {
    id: Number(rawProfile['id']) || 0,
    userId: String(rawProfile['userId'] || rawProfile['user_id'] || source['userId'] || source['user_id'] || ''),
    xenditCustomerId: (rawProfile['xenditCustomerId'] ||
      rawProfile['xendit_customer_id'] ||
      source['xenditCustomerId'] ||
      source['xendit_customer_id'] ||
      null) as string | null,
    companyName: (rawProfile['companyName'] ||
      rawProfile['company_name'] ||
      source['companyName'] ||
      source['company_name'] ||
      null) as string | null,
    defaultDeliveryMethod: (rawProfile['defaultDeliveryMethod'] ||
      rawProfile['default_delivery_method'] ||
      null) as DeliveryMethod | null,
    defaultPaymentMethod: (rawProfile['defaultPaymentMethod'] ||
      rawProfile['default_payment_method'] ||
      null) as PaymentMethod | null,
    defaultShippingAddressId: (rawProfile['defaultShippingAddressId'] ||
      rawProfile['default_shipping_address_id'] ||
      null) as string | null,
    defaultBillingAddressId: (rawProfile['defaultBillingAddressId'] ||
      rawProfile['default_billing_address_id'] ||
      null) as string | null,
    walletBalance: Number(rawProfile['walletBalance'] || rawProfile['wallet_balance'] || 0),
    discount: Number(rawProfile['discount'] || 0),
    shippingAddress: (rawProfile['shippingAddress'] ||
      rawProfile['shipping_address'] ||
      null) as Address | null,
    billingAddress: (rawProfile['billingAddress'] ||
      rawProfile['billing_address'] ||
      null) as Address | null,
    createdAt: (rawProfile['createdAt'] || rawProfile['created_at'] || null) as string | null,
    updatedAt: (rawProfile['updatedAt'] || rawProfile['updated_at'] || null) as string | null,
  };
};

const extractOrderResponse = (input: unknown): CustomerOrderResponse => {
  const source = input as Record<string, unknown>;
  return (source['data'] as CustomerOrderResponse | undefined) ?? (input as CustomerOrderResponse);
};

const getErrorMessage = (error: unknown, fallback: string): string => {
  const source = error as { error?: { message?: string }; message?: string };
  return source.error?.message || source.message || fallback;
};

const initialState: CheckoutState = {
  shippingAddress: null,
  billingAddress: null,
  fulfillmentMethod: DeliveryMethod.PICKUP,
  paymentMethod: null,
  selectedWarehouse: null,
  addresses: [],
  variationStocks: [],
  pickupAvailability: [],
  customerProfile: null,
  cartItems: [],
  shippingFee: 0,
  shippingFeeDetails: null,
  isLoadingShippingFee: false,
  isLoadingAddresses: false,
  isLoadingStocks: false,
  isLoadingPickupAvailability: false,
  isLoadingCoupons: false,
  fulfillmentMethodLocked: false,
  isSavingAddress: false,
  isSettingDefaultAddress: false,
  isSubmitting: false,
  activeCoupons: [],
  availableCoupons: [],
  isLoadingAvailableCoupons: false,
  isClaimingCoupon: false,
  selectedCustomerCouponId: null,
  userContactNo: null,
  error: null,
};

export const CheckoutStore = signalStore(
  { providedIn: 'root' },
  withState<CheckoutState>(initialState),
  withComputed(store => ({
    isLoading: computed(
      () =>
        store.isLoadingAddresses() ||
        store.isLoadingStocks() ||
        store.isLoadingPickupAvailability() ||
        store.isLoadingCoupons()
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
  })),
  withComputed((store, cartStore = inject(CartStore)) => ({
    suggestedWarehouse: computed(() => {
      const cartWhId = cartStore.selectedWarehouseId();
      const pickupAvailability = store.pickupAvailability();

      if (cartWhId && pickupAvailability.length > 0) {
        const cartWh = pickupAvailability.find(
          p => String(p.warehouse?.id) === String(cartWhId) && p.status !== WarehouseAvailabilityStatus.NONE
        )?.warehouse;
        if (cartWh) return cartWh;
      }

      if (pickupAvailability.length > 0) {
        // Prioritize fully stocked, then backorder, then default if available
        const fullStock = pickupAvailability.find(p => p.status === WarehouseAvailabilityStatus.FULL);
        if (fullStock?.warehouse) return fullStock.warehouse;

        const backorder = pickupAvailability.find(p => p.status === WarehouseAvailabilityStatus.PARTIAL_BACKORDER);
        if (backorder?.warehouse) return backorder.warehouse;

        const defaultWh = pickupAvailability.find(p => p.warehouse?.isDefault && p.status !== WarehouseAvailabilityStatus.NONE);
        if (defaultWh?.warehouse) return defaultWh.warehouse;

        const anyViable = pickupAvailability.find(p => p.status !== WarehouseAvailabilityStatus.NONE);
        if (anyViable?.warehouse) return anyViable.warehouse;
      }

      const activeWarehouses = store.allActiveWarehouses();
      if (cartWhId && activeWarehouses.length > 0) {
        const cartWh = activeWarehouses.find(w => String(w.id) === String(cartWhId));
        if (cartWh) return cartWh;
      }

      if (activeWarehouses.length > 0) {
        const defaultWh = activeWarehouses.find(w => w.isDefault);
        if (defaultWh) return defaultWh;
      }

      return activeWarehouses[0] ?? null;
    }),

    warehousesWithStockStatus: computed(() => {
      const pickupAvailability = store.pickupAvailability();

      const statusPriority: Record<WarehouseAvailabilityStatus, number> = {
        [WarehouseAvailabilityStatus.FULL]: 1,
        [WarehouseAvailabilityStatus.PARTIAL_BACKORDER]: 2,
        [WarehouseAvailabilityStatus.PARTIAL_NOT_CARRIED]: 3,
        [WarehouseAvailabilityStatus.NONE]: 4,
      };

      const sorted = [...pickupAvailability].sort((a, b) => {
        const priorityA = statusPriority[a.status] ?? 99;
        const priorityB = statusPriority[b.status] ?? 99;
        if (priorityA !== priorityB) return priorityA - priorityB;
        return (b.warehouse?.isDefault ? 1 : 0) - (a.warehouse?.isDefault ? 1 : 0);
      });

      return sorted.map(p => ({
        warehouse: p.warehouse,
        status: p.status,
        itemDetails: p.itemDetails,
        // Derived booleans for template convenience
        isFullyStocked: p.status === WarehouseAvailabilityStatus.FULL,
        requiresBackorder: p.status === WarehouseAvailabilityStatus.PARTIAL_BACKORDER,
        hasRestrictedItems: p.status === WarehouseAvailabilityStatus.PARTIAL_NOT_CARRIED,
        isUnavailable: p.status === WarehouseAvailabilityStatus.NONE,
      }));
    }),
  })),
  withMethods(store => ({
    setFulfillmentMethod: (method: DeliveryMethod) => {
      patchState(store, {
        fulfillmentMethod: method,
        ...(method === DeliveryMethod.PICKUP ? { shippingFee: 0, shippingFeeDetails: null } : {}),
      });
      if (!store.selectedWarehouse() && store.suggestedWarehouse()) {
        patchState(store, { selectedWarehouse: store.suggestedWarehouse() });
      }
    },
    setShippingAddress: (address: Address) => patchState(store, { shippingAddress: address }),
    setBillingAddress: (address: Address | null) => patchState(store, { billingAddress: address }),
    setPaymentMethod: (method: PaymentMethod | null) =>
      patchState(store, { paymentMethod: method }),
    setSelectedWarehouse: (warehouse: Warehouse | null) =>
      patchState(store, { selectedWarehouse: warehouse }),
    setSelectedCouponId: (id: number | null) => patchState(store, { selectedCustomerCouponId: id }),
    setActiveCoupons: (coupons: CustomerCouponWithDetails[]) =>
      patchState(store, { activeCoupons: coupons }),
    lockFulfillmentMethod: () => patchState(store, { fulfillmentMethodLocked: true }),
    unlockFulfillmentMethod: () => patchState(store, { fulfillmentMethodLocked: false }),
    setCartItems: (items: { variationId: number; quantity: number }[]) =>
      patchState(store, { cartItems: items }),
  })),
  withMethods(
    (
      store,
      checkoutApi = inject(CheckoutApi),
      userApi = inject(UserApi),
      router = inject(Router),
      messageService = inject(MessageService),
      cartStore = inject(CartStore)
    ) => ({
      loadAddresses: rxMethod<string>(
        pipe(
          tap(() => patchState(store, { isLoadingAddresses: true })),
          switchMap(userId =>
            userApi.getAddresses(userId).pipe(
              tapResponse({
                next: res => {
                  const data = ((res as unknown as Record<string, unknown>)['data'] ??
                    res) as Address[];
                  patchState(store, {
                    addresses: data || [],
                    error: null,
                    isLoadingAddresses: false,
                  });
                },
                error: (err: unknown) => {
                  const detail = getErrorMessage(err, 'Unable to load your saved addresses.');
                  patchState(store, { error: detail, isLoadingAddresses: false });
                  messageService.add({
                    severity: 'error',
                    summary: 'Addresses Unavailable',
                    detail,
                  });
                },
              })
            )
          )
        )
      ),
      loadCustomerProfile: rxMethod<string>(
        pipe(
          switchMap(userId =>
            userApi.getCustomer(userId).pipe(
              tapResponse({
                next: res => {
                  const source = res as unknown as Record<string, unknown>;
                  const data = (source['data'] || source) as Record<string, unknown>;
                  const rawProfile =
                    (data['customerProfile'] as Record<string, unknown> | undefined) ||
                    (data['customer_profile'] as Record<string, unknown> | undefined) ||
                    data;
                  const contactNo = (data['contactNo'] || data['contact_no'] || null) as
                    | string
                    | null;

                  if (!rawProfile) return;

                  const profile = mapCustomerProfile(rawProfile);
                  if (!profile) return;

                  const existing = store.customerProfile();
                  const mergedProfile: CustomerProfile = {
                    ...profile,
                    companyName: profile.companyName || existing?.companyName || null,
                  };

                  patchState(store, {
                    customerProfile: mergedProfile,
                    userContactNo: contactNo || store.userContactNo(),
                  });

                  // Only apply the profile default if the component has not already locked
                  // the fulfillment method (e.g. after restoring preferences from a failed payment).
                  if (profile.defaultDeliveryMethod && !store.fulfillmentMethodLocked()) {
                    store.setFulfillmentMethod(profile.defaultDeliveryMethod);
                  }
                },
                error: (err: unknown) => {
                  const detail = getErrorMessage(err, 'Unable to load your customer profile.');
                  patchState(store, { error: detail });
                  messageService.add({
                    severity: 'error',
                    summary: 'Profile Unavailable',
                    detail,
                  });
                },
              })
            )
          )
        )
      ),
      loadVariationStocks: rxMethod<number[]>(
        pipe(
          tap(() => patchState(store, { isLoadingStocks: true })),
          switchMap(ids =>
            checkoutApi.getVariationStocks(ids).pipe(
              tapResponse({
                next: res => {
                  const data = ((res as unknown as Record<string, unknown>)['data'] ??
                    res) as Variation[];
                  patchState(store, {
                    variationStocks: data || [],
                    error: null,
                    isLoadingStocks: false,
                  });
                },
                error: (err: unknown) => {
                  const detail = getErrorMessage(err, 'Unable to load item stock availability.');
                  patchState(store, { error: detail, isLoadingStocks: false });
                  messageService.add({
                    severity: 'error',
                    summary: 'Stock Unavailable',
                    detail,
                  });
                },
              })
            )
          )
        )
      ),
      loadPickupAvailability: rxMethod<{ variationId: number; quantity: number }[]>(
        pipe(
          tap(() =>
            patchState(store, { pickupAvailability: [], isLoadingPickupAvailability: true })
          ),
          switchMap(req =>
            checkoutApi.getPickupAvailability(req).pipe(
              tapResponse({
                next: res => {
                  const data = ((res as unknown as Record<string, unknown>)['data'] ??
                    res) as PickupAvailabilityResult[];
                  patchState(store, {
                    pickupAvailability: data || [],
                    error: null,
                    isLoadingPickupAvailability: false,
                  });
                },
                error: (err: unknown) => {
                  const detail = getErrorMessage(err, 'Unable to load warehouse availability.');
                  patchState(store, { error: detail, isLoadingPickupAvailability: false });
                  messageService.add({
                    severity: 'error',
                    summary: 'Fulfillment Unavailable',
                    detail,
                  });
                },
              })
            )
          )
        )
      ),
      setDefaultShippingAddress: rxMethod<{ userId: string; addressId: string }>(
        pipe(
          tap(() => patchState(store, { isSettingDefaultAddress: true, error: null })),
          switchMap(({ userId, addressId }) =>
            userApi.setDefaultShippingAddress(userId, addressId).pipe(
              tapResponse({
                next: res => {
                  const profile = mapCustomerProfile(res);
                  const existing = store.customerProfile();
                  const updatedProfile = profile
                    ? {
                        ...existing,
                        ...profile,
                        companyName: profile.companyName || existing?.companyName || null,
                      }
                    : existing;
                  const selected =
                    store.addresses().find(address => address.id === addressId) ??
                    store.shippingAddress();
                  patchState(store, {
                    customerProfile: updatedProfile,
                    shippingAddress: selected ?? null,
                    error: null,
                    isSettingDefaultAddress: false,
                  });
                  messageService.add({
                    severity: 'success',
                    summary: 'Default Address Updated',
                    detail: 'Your default shipping address has been updated.',
                  });
                },
                error: (err: unknown) => {
                  const detail = getErrorMessage(
                    err,
                    'Unable to update your default shipping address.'
                  );
                  patchState(store, {
                    error: detail,
                    isSettingDefaultAddress: false,
                  });
                  messageService.add({
                    severity: 'error',
                    summary: 'Address Update Failed',
                    detail,
                  });
                },
              })
            )
          )
        )
      ),

      loadActiveCoupons: rxMethod<void>(
        pipe(
          tap(() => patchState(store, { isLoadingCoupons: true, isLoadingAvailableCoupons: true })),
          switchMap(() =>
            forkJoin({
              active: userApi.getActiveCoupons(),
              available: userApi.getAvailableCoupons(),
            }).pipe(
              tapResponse({
                next: ({ active, available }) =>
                  patchState(store, {
                    activeCoupons: active || [],
                    availableCoupons: available || [],
                    error: null,
                    isLoadingCoupons: false,
                    isLoadingAvailableCoupons: false,
                  }),
                error: (err: unknown) => {
                  const detail = getErrorMessage(err, 'Unable to load your coupons.');
                  patchState(store, {
                    error: detail,
                    isLoadingCoupons: false,
                    isLoadingAvailableCoupons: false,
                  });
                  messageService.add({
                    severity: 'error',
                    summary: 'Coupons Unavailable',
                    detail,
                  });
                },
              })
            )
          )
        )
      ),

      claimAndApplyCoupon: rxMethod<{
        couponId: string;
        onSuccess?: (coupon: CustomerCouponWithDetails) => void;
      }>(
        pipe(
          tap(() => patchState(store, { isClaimingCoupon: true })),
          switchMap(({ couponId, onSuccess }) =>
            userApi.claimCoupon(couponId).pipe(
              tapResponse({
                next: res => {
                  const updatedAvailable = store.availableCoupons().filter(c => c.id !== couponId);
                  const updatedActive = [res, ...store.activeCoupons().filter(c => c.customerCouponId !== res.customerCouponId)];
                  patchState(store, {
                    availableCoupons: updatedAvailable,
                    activeCoupons: updatedActive,
                    selectedCustomerCouponId: res.customerCouponId,
                    isClaimingCoupon: false,
                  });
                  messageService.add({
                    severity: 'success',
                    summary: 'Coupon Applied!',
                    detail: `Coupon ${res.code} was claimed and applied to your order.`,
                  });
                  onSuccess?.(res);
                },
                error: (err: unknown) => {
                  const detail = getErrorMessage(err, 'Unable to claim coupon.');
                  patchState(store, { isClaimingCoupon: false });
                  messageService.add({
                    severity: 'error',
                    summary: 'Claim Failed',
                    detail,
                  });
                },
              })
            )
          )
        )
      ),

      claimByCodeAndApply: rxMethod<{
        code: string;
        onSuccess?: (coupon: CustomerCouponWithDetails) => void;
      }>(
        pipe(
          tap(() => patchState(store, { isClaimingCoupon: true })),
          switchMap(({ code, onSuccess }) =>
            userApi.claimCouponByCode(code).pipe(
              tapResponse({
                next: res => {
                  const updatedAvailable = store
                    .availableCoupons()
                    .filter(c => c.code.toLowerCase() !== code.toLowerCase());
                  const updatedActive = [res, ...store.activeCoupons().filter(c => c.customerCouponId !== res.customerCouponId)];
                  patchState(store, {
                    availableCoupons: updatedAvailable,
                    activeCoupons: updatedActive,
                    selectedCustomerCouponId: res.customerCouponId,
                    isClaimingCoupon: false,
                  });
                  messageService.add({
                    severity: 'success',
                    summary: 'Coupon Applied!',
                    detail: `Coupon ${res.code} was applied to your order.`,
                  });
                  onSuccess?.(res);
                },
                error: (err: unknown) => {
                  const detail = getErrorMessage(err, 'Invalid or expired promo code.');
                  patchState(store, { isClaimingCoupon: false });
                  messageService.add({
                    severity: 'error',
                    summary: 'Promo Code Failed',
                    detail,
                  });
                },
              })
            )
          )
        )
      ),

      createAddress: rxMethod<{
        userId: string;
        address: Omit<import('@pentacore/validators').AddressDto, 'userId'>;
        setAsDefault: boolean;
      }>(
        pipe(
          tap(() => patchState(store, { isSavingAddress: true, error: null })),
          switchMap(({ userId, address, setAsDefault }) =>
            userApi.storeAddress(userId, address).pipe(
              switchMap(res => {
                if (!setAsDefault) {
                  return of({ newAddress: res, profile: null as CustomerProfile | null });
                }

                return userApi.setDefaultShippingAddress(userId, res.id).pipe(
                  map(profileRes => ({
                    newAddress: res,
                    profile: mapCustomerProfile(profileRes),
                  }))
                );
              }),
              tapResponse({
                next: res => {
                  const newAddr = res.newAddress;
                  const existing = store.customerProfile();
                  const updatedProfile = res.profile
                    ? {
                        ...existing,
                        ...res.profile,
                        companyName: res.profile.companyName || existing?.companyName || null,
                      }
                    : existing;
                  patchState(store, {
                    addresses: [...store.addresses(), newAddr],
                    shippingAddress: newAddr,
                    customerProfile: updatedProfile,
                    error: null,
                    isSavingAddress: false,
                  });
                  messageService.add({
                    severity: 'success',
                    summary: 'Address Saved',
                    detail: 'Your new shipping address has been saved successfully.',
                  });
                },
                error: (err: unknown) => {
                  const detail = getErrorMessage(err, 'Unable to save your shipping address.');
                  patchState(store, { error: detail, isSavingAddress: false });
                  messageService.add({
                    severity: 'error',
                    summary: 'Address Save Failed',
                    detail,
                  });
                },
              })
            )
          )
        )
      ),

      updateAddress: rxMethod<{
        userId: string;
        addressId: string;
        address: import('@pentacore/validators').AddressUpdateRequest;
        setAsDefault: boolean;
      }>(
        pipe(
          tap(() => patchState(store, { isSavingAddress: true, error: null })),
          switchMap(({ userId, addressId, address, setAsDefault }) =>
            userApi.updateAddress(userId, addressId, address).pipe(
              switchMap(res => {
                if (!setAsDefault) {
                  return of({ updatedAddress: res, profile: null as CustomerProfile | null });
                }

                return userApi.setDefaultShippingAddress(userId, res.id).pipe(
                  map(profileRes => ({
                    updatedAddress: res,
                    profile: mapCustomerProfile(profileRes),
                  }))
                );
              }),
              tapResponse({
                next: res => {
                  const updatedAddr = res.updatedAddress;
                  const existing = store.customerProfile();
                  const updatedProfile = res.profile
                    ? {
                        ...existing,
                        ...res.profile,
                        companyName: res.profile.companyName || existing?.companyName || null,
                      }
                    : existing;

                  const updatedAddresses = store
                    .addresses()
                    .map(a => (a.id === updatedAddr.id ? updatedAddr : a));

                  const currentShipping = store.shippingAddress();
                  const updatedShipping =
                    currentShipping?.id === updatedAddr.id || setAsDefault
                      ? updatedAddr
                      : currentShipping;

                  patchState(store, {
                    addresses: updatedAddresses,
                    shippingAddress: updatedShipping,
                    customerProfile: updatedProfile,
                    error: null,
                    isSavingAddress: false,
                  });
                  messageService.add({
                    severity: 'success',
                    summary: 'Address Updated',
                    detail: 'Your shipping address has been updated successfully.',
                  });
                },
                error: (err: unknown) => {
                  const detail = getErrorMessage(err, 'Unable to update your shipping address.');
                  patchState(store, { error: detail, isSavingAddress: false });
                  messageService.add({
                    severity: 'error',
                    summary: 'Address Update Failed',
                    detail,
                  });
                },
              })
            )
          )
        )
      ),

      placeOrder: rxMethod<CustomerOrderCreateRequest>(
        pipe(
          tap(() => patchState(store, { isSubmitting: true, error: null })),
          switchMap(payload => {
            const finalPayload = {
              ...payload,
              customerCouponId: store.selectedCustomerCouponId() ?? undefined,
            };
            return checkoutApi.createOrder(finalPayload).pipe(
              tapResponse({
                next: res => {
                  patchState(store, { isSubmitting: false, error: null });
                  cartStore.loadItems();
                  const order = extractOrderResponse(res);
                  void router.navigate([`/account/orders/${order.id}/details`], {
                    queryParams: { orderCreated: 'true' },
                  });
                },
                error: (err: unknown) => {
                  const detail = getErrorMessage(err, 'Unable to place your order right now.');
                  patchState(store, { error: detail, isSubmitting: false });
                },
              })
            );
          })
        )
      ),
      calculateShippingFee: rxMethod<{
        warehouseId: string;
        cityCode: string;
        variationIds: number[];
      }>(
        pipe(
          tap(() => patchState(store, { isLoadingShippingFee: true })),
          switchMap(params =>
            checkoutApi.calculateShippingFee(params).pipe(
              tapResponse({
                next: res =>
                  patchState(store, {
                    shippingFee: Number(res.cost) || 0,
                    shippingFeeDetails: res,
                    isLoadingShippingFee: false,
                  }),
                error: () =>
                  patchState(store, {
                    shippingFee: 0,
                    shippingFeeDetails: null,
                    isLoadingShippingFee: false,
                  }),
              })
            )
          )
        )
      ),

      reset: () => patchState(store, initialState),
    })
  ),
  withHooks({
    onInit(store, authService = inject(AuthService)) {
      authService.authEvents.subscribe(event => {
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
