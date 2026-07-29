import {
  Component,
  computed,
  effect,
  inject,
  linkedSignal,
  OnInit,
  PLATFORM_ID,
  signal,
  untracked,
} from '@angular/core';
import { ConfirmationService, MessageService } from 'primeng/api';
import { CommonModule, isPlatformBrowser, Location, NgOptimizedImage } from '@angular/common';
import { Title } from '@angular/platform-browser';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { DividerModule } from 'primeng/divider';
import { DialogModule } from 'primeng/dialog';
import { RadioButtonModule } from 'primeng/radiobutton';
import { ListboxModule } from 'primeng/listbox';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { TooltipModule } from 'primeng/tooltip';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { CheckboxModule } from 'primeng/checkbox';

import { CartStore } from '../../../cart/store/cart.store';
import { CheckoutStore } from '../../store/checkout.store';
import { AuthService } from '../../../../core/services/auth-service';
import {
  Address,
  CustomerOrder,
  CustomerCouponWithDetails,
  CustomerOrderStatus,
  CustomerPaymentMethodDto,
  DeliveryMethod,
  PaymentMethod,
  PaymentMethodType,
  Psgc,
  PsgcCityMunicipality,
  Warehouse,
  WarehouseItemStatus,
} from '@pentacore/models';
import { CustomerOrderCreateRequest, UpdateCustomerRequest } from '@pentacore/validators';
import { AddressApiService } from '../../../../shared/services/address-api';
import { OrdersApiService } from '../../../orders/services/orders-api.service';
import { getImageUrl } from '../../../../core/services/get-image-url';
import { getPaymentMethodIcon } from '../../../../shared/utils/payment';
import { FulfillmentSelectDialogue } from '../fulfillment-select-dialogue/fulfillment-select-dialogue';
import {
  PaymentMethodSelect,
  PAYMENT_GROUPS,
} from '../payment-method-select/payment-method-select';
import { CouponSelect } from '../coupon-select/coupon-select';
import { OrderStatusDialogue } from '../order-status-dialogue/order-status-dialogue';

export interface XenditPaymentChannel {
  label: string;
  code: string;
  type: PaymentMethodType;
  icon: string;
  maxLimit?: number;
  minLimit?: number;
}

export interface UserInfo {
  id: string;
  name: string;
  company: string;
  address: string;
  email: string;
  phone: string;
}

export interface ProductSpec {
  label: string;
  val: string;
}

export interface CartItem {
  id: number;
  productId: number;
  categoryId: number;
  variationId: number;
  name: string;
  image: string;
  price: number;
  qty: number;
  specs: ProductSpec[];
  warning?: string;
  stock?: number;
}

interface DirectCheckoutItem {
  productId: number;
  categoryId: number;
  variationId: number;
  name: string;
  image: string;
  price: number;
  qty: number;
  specs: ProductSpec[];
}

export interface FulfillmentMethod {
  id: string;
  method: string;
  charge: number;
}

export interface PaymentMethodProp {
  id: string;
  method: string;
}

@Component({
  selector: 'app-checkout-page',
  standalone: true,
  imports: [
    CommonModule,
    ButtonModule,
    CardModule,
    FormsModule,
    DividerModule,
    DialogModule,
    RadioButtonModule,
    ListboxModule,
    ProgressSpinnerModule,
    TooltipModule,
    InputTextModule,
    SelectModule,
    NgOptimizedImage,
    RouterModule,
    FulfillmentSelectDialogue,
    PaymentMethodSelect,
    CouponSelect,
    OrderStatusDialogue,
    CheckboxModule,
  ],
  templateUrl: './checkout-page.html',
  styleUrl: './checkout-page.scss',
})
export class CheckoutPage implements OnInit {
  private titleService = inject(Title);
  private location = inject(Location);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private platformId = inject(PLATFORM_ID);
  private confirmationService = inject(ConfirmationService);

  checkoutStatus = signal<
    'verifying' | 'awaiting_payment' | 'success' | 'failure' | 'cancel' | null
  >(null);
  orderId = signal<string | null>(null);
  statusVisible = computed(() => this.checkoutStatus() !== null);
  private readonly autoCancelledFailureOrders = new Set<string>();
  private awaitingPaymentPollTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    this.titleService.setTitle('Checkout');
    this.captureDirectCheckoutItem();

    // Synchronously restore preferences if returning from a failed payment.
    // This MUST happen before the first render, otherwise the sourceItems
    // computed signal will briefly fall back to the cart items before the async
    // route.queryParams subscription fires, causing a visual flash.
    const snapshotStatus = this.route.snapshot.queryParams['status'];
    if (snapshotStatus && isPlatformBrowser(this.platformId)) {
      this.restoreCheckoutPreferences();
    }

    if (isPlatformBrowser(this.platformId)) {
      this.cleanupStaleDialogState();
      setTimeout(() => this.cleanupStaleDialogState(), 0);
      setTimeout(() => this.cleanupStaleDialogState(), 200);
    }

    this.route.queryParams.subscribe(params => {
      const status = params['status'];
      const orderId = params['orderId'];
      const recovered = params['recovered'];

      if (recovered === 'true' && isPlatformBrowser(this.platformId)) {
        this.restoreCheckoutPreferences();
        this.location.replaceState('/checkout');
        this.checkoutStatus.set('failure');
        return;
      }

      if (orderId) {
        this.orderId.set(orderId);
      }

      if (status === 'success') {
        this.checkoutStatus.set('verifying');
        if (orderId) {
          this.validateSuccessfulCheckout(orderId);
        } else {
          this.checkoutStatus.set('failure');
        }
      } else if (status === 'failure' || status === 'cancel') {
        this.checkoutStatus.set(status);
        if (orderId) {
          this.autoCancelFailedCheckoutOrder(orderId, status);
        }
      }
    });
  }

  isPaymentCode = computed(() => {
    const url = this.lastOrder()?.paymentUrl || this.lastOrder()?.payment_url;
    return !!url?.startsWith('CODE:');
  });

  paymentCode = computed(() => {
    const url = this.lastOrder()?.paymentUrl || this.lastOrder()?.payment_url;
    if (url?.startsWith('CODE:')) {
      return url.substring(5);
    }
    return null;
  });

  isChannelDisabled(ch: XenditPaymentChannel): boolean {
    if (ch.type === PaymentMethodType.PENTACORE_WALLET) {
      return this.total() > this.walletBalance();
    }
    const total = this.total();
    if (ch.minLimit && total < ch.minLimit) return true;
    if (ch.maxLimit && total > ch.maxLimit) return true;
    return false;
  }

  protected cartStore = inject(CartStore);
  protected checkoutStore = inject(CheckoutStore);
  private ordersApi = inject(OrdersApiService);
  lastOrder = signal<CustomerOrder | null>(null);
  selectedAddress = this.checkoutStore.shippingAddress;
  private authService = inject(AuthService);
  private messageService = inject(MessageService);

  readonly DeliveryMethod = DeliveryMethod;
  readonly PaymentMethod = PaymentMethod;

  subtotal = computed(() => this.items().reduce((sum, item) => sum + item.price * item.qty, 0));

  selectedWarehouseStatus = computed(() => {
    return this.checkoutStore
      .warehousesWithStockStatus()
      .find(w => w.warehouse.id === this.checkoutStore.selectedWarehouse()?.id);
  });

  selectedCoupon = computed(() => {
    const coupons = this.checkoutStore.activeCoupons();
    const selectedId = this.checkoutStore.selectedCustomerCouponId();
    return coupons.find(c => c.customerCouponId === selectedId) || null;
  });

  couponValidationInfo = computed(() => {
    const coupons = this.checkoutStore.activeCoupons();
    const subtotal = this.subtotal();
    const cartItems = this.items();

    return coupons.reduce(
      (acc, c) => {
        const minPurchase = Number(c.minimumPurchaseAmount || 0);

        const hasProducts = c.products && c.products.length > 0;
        const hasCategories = c.categories && c.categories.length > 0;

        let applicableSubtotal = subtotal;

        if (hasProducts) {
          const couponProductIds = (c.products || []).map(p => p.id);
          applicableSubtotal = cartItems
            .filter(item => couponProductIds.includes(item.productId))
            .reduce((sum, item) => sum + item.price * item.qty, 0);
        } else if (hasCategories) {
          const couponCategoryIds = (c.categories || []).map(cat => cat.id);
          applicableSubtotal = cartItems
            .filter(item => couponCategoryIds.includes(item.categoryId))
            .reduce((sum, item) => sum + item.price * item.qty, 0);
        }

        const meetsMinPurchase = applicableSubtotal >= minPurchase;
        let isApplicable = applicableSubtotal > 0;
        let reason = '';

        if (hasProducts && applicableSubtotal === 0) {
          isApplicable = false;
          reason = 'This coupon is only applicable to specific products.';
        } else if (hasCategories && applicableSubtotal === 0) {
          isApplicable = false;
          reason = 'This coupon is only applicable to specific categories.';
        }

        const amountNeeded = meetsMinPurchase ? 0 : minPurchase - applicableSubtotal;

        acc[c.customerCouponId] = {
          isApplicable: isApplicable && meetsMinPurchase,
          amountNeeded,
          message: isApplicable
            ? meetsMinPurchase
              ? ''
              : `Add ₱${amountNeeded.toLocaleString(undefined, { minimumFractionDigits: 2 })} more eligible items to use this coupon`
            : reason,
        };
        return acc;
      },
      {} as Record<number, { isApplicable: boolean; amountNeeded: number; message: string }>
    );
  });

  customerDiscountPercentage = computed(() => {
    return this.checkoutStore.customerProfile()?.discount ?? 0;
  });

  customerDiscountAmount = computed(() => {
    const percentage = this.customerDiscountPercentage();
    if (percentage <= 0) return 0;
    return this.subtotal() * (percentage / 100);
  });

  couponDiscountAmount = computed(() => {
    const coupon = this.selectedCoupon();
    if (!coupon) return 0;

    const cartItems = this.items();
    const subtotal = this.subtotal();

    const hasProducts = coupon.products && coupon.products.length > 0;
    const hasCategories = coupon.categories && coupon.categories.length > 0;

    let applicableSubtotal = subtotal;

    if (hasProducts) {
      const productIds = coupon.products!.map(p => p.id);
      applicableSubtotal = cartItems
        .filter(item => productIds.includes(item.productId))
        .reduce((sum, item) => sum + item.price * item.qty, 0);
    } else if (hasCategories) {
      const categoryIds = coupon.categories!.map(cat => cat.id);
      applicableSubtotal = cartItems
        .filter(item => categoryIds.includes(item.categoryId))
        .reduce((sum, item) => sum + item.price * item.qty, 0);
    }

    if (applicableSubtotal <= 0) return 0;

    const minPurchase = Number(coupon.minimumPurchaseAmount || 0);
    if (subtotal < minPurchase) return 0;

    let discount = 0;
    if (coupon.isPercentage) {
      discount = applicableSubtotal * (Number(coupon.rawDiscountValue) / 100);
    } else {
      discount = Math.min(Number(coupon.rawDiscountValue), applicableSubtotal);
    }

    if (coupon.maximumDiscount) {
      const maxDiscount = Number(coupon.maximumDiscount);
      if (discount > maxDiscount) {
        discount = maxDiscount;
      }
    }

    return discount;
  });

  discountAmount = computed(() => {
    const couponDisc = this.couponDiscountAmount();
    const customerDisc = this.customerDiscountAmount();
    return Math.max(couponDisc, customerDisc);
  });

  vatAmount = computed(() => {
    const taxable = this.subtotal() - this.discountAmount();
    return taxable > 0 ? Number((taxable * 0.12).toFixed(2)) : 0;
  });

  fulfillment = computed<FulfillmentMethod>(() => {
    const method = this.checkoutStore.fulfillmentMethod();
    return {
      id: method,
      method: method === DeliveryMethod.PICKUP ? 'Store Pickup' : 'Company Delivery',
      charge: method === DeliveryMethod.DELIVERY ? 150 : 0,
    };
  });

  total = computed(() => {
    return this.subtotal() - this.discountAmount() + this.vatAmount() + this.fulfillment().charge;
  });

  hasFulfillmentIssues = computed(() => {
    const status = this.selectedWarehouseStatus();
    if (!status) return false;
    return !status.isFullyStocked;
  });

  fulfillmentStatusLabel = computed(() => {
    const status = this.selectedWarehouseStatus();
    if (!status || status.isFullyStocked) return 'For Pickup';
    if (status.requiresBackorder) return 'Includes Backorder';
    if (status.hasRestrictedItems) return 'Some Items Unavailable Here';
    return 'Incomplete';
  });

  fulfillmentStatusClass = computed(() => {
    const status = this.selectedWarehouseStatus();
    if (!status || status.isFullyStocked) return 'ready';
    if (status.requiresBackorder) return 'backorder';
    if (status.hasRestrictedItems) return 'restricted';
    return 'partial';
  });

  getWarehouseStatusLabel(
    item: ReturnType<typeof this.checkoutStore.warehousesWithStockStatus>[number]
  ): string {
    if (item.isFullyStocked) return 'In Stock';
    if (item.requiresBackorder && !item.hasRestrictedItems) return 'Backorder Required';
    if (item.hasRestrictedItems && !item.requiresBackorder) return 'Items Not Available Here';
    if (item.hasRestrictedItems) return 'Partial – Items Restricted';
    if (item.isUnavailable) return 'Not Available';
    return 'Partial';
  }

  getWarehouseStatusClass(
    item: ReturnType<typeof this.checkoutStore.warehousesWithStockStatus>[number]
  ): string {
    if (item.isFullyStocked) return 'status-ok';
    if (item.requiresBackorder && !item.hasRestrictedItems) return 'status-backorder';
    if (item.hasRestrictedItems) return 'status-restricted';
    if (item.isUnavailable) return 'status-none';
    return 'status-partial';
  }

  getWarehouseTooltip(
    item: ReturnType<typeof this.checkoutStore.warehousesWithStockStatus>[number]
  ): string {
    if (item.isFullyStocked) return 'All items in your cart are available at this location.';

    const notCarried =
      item.itemDetails?.filter(d => d.itemStatus === WarehouseItemStatus.NOT_CARRIED) ?? [];
    const outOfStock =
      item.itemDetails?.filter(d => d.itemStatus === WarehouseItemStatus.OUT_OF_STOCK) ?? [];

    const parts: string[] = [];
    if (outOfStock.length > 0) {
      parts.push(`${outOfStock.length} item(s) need backorder (out of stock).`);
    }
    if (notCarried.length > 0) {
      parts.push(`${notCarried.length} item(s) are not carried at this location.`);
    }
    return parts.join(' ') || 'Some items cannot be fulfilled here.';
  }

  validationMessage = computed(() => {
    if (this.checkoutStore.isSavingAddress())
      return 'Please wait while your address is being saved.';
    if (!this.userEmail()?.trim()) return 'Please provide an email address.';
    if (!this.userPhone()?.trim()) return 'Please provide a phone number.';
    if (!this.userAddress()?.trim()) return 'Please enter a shipping address.';
    if (
      this.checkoutStore.fulfillmentMethod() === DeliveryMethod.PICKUP &&
      !this.checkoutStore.selectedWarehouse()
    ) {
      return 'Please select a warehouse for pickup.';
    }
    // A saved method is always valid (it's already active on Xendit's end)
    if (this.selectedSavedMethod()) return null;
    const channel = this.selectedChannel();
    if (!channel) return 'Please select a payment method.';
    if (this.isChannelDisabled(channel)) {
      if (channel.type === PaymentMethodType.PENTACORE_WALLET) {
        return 'Insufficient wallet balance for this purchase.';
      }
      if (channel.minLimit && this.total() < channel.minLimit) {
        return `Order amount must be at least ₱${channel.minLimit.toFixed(2)} for this method.`;
      }
      return 'Payment amount exceeds maximum limit for this channel.';
    }
    return null;
  });

  isCheckoutIncomplete = computed(() => !!this.validationMessage());

  showFulfillmentDialog = signal(false);
  showPaymentDialog = signal(false);
  showPromoDialog = signal(false);

  // --- Payment Method Selection ---
  /** Pseudo-type token used when the user selects a saved reusable method */
  readonly SAVED_METHOD_TYPE = 'SAVED' as const;
  selectedPaymentType = signal<PaymentMethodType | 'SAVED' | ''>('');
  selectedChannel = signal<XenditPaymentChannel | null>(null);
  selectedSavedMethod = signal<CustomerPaymentMethodDto | null>(null);

  readonly paymentGroups = PAYMENT_GROUPS;

  // PSGC Address Form
  private addressApi = inject(AddressApiService);

  showNewAddressForm = signal(false);
  addressFormAttempted = signal(false);
  setNewAddressAsDefault = signal(true);
  provinces = signal<Psgc[]>([]);
  citiesMunicipalities = signal<PsgcCityMunicipality[]>([]);
  isLoadingProvinces = signal(false);
  isLoadingCities = signal(false);
  newAddress = signal({
    addressLine: '',
    province: null as Psgc | null,
    cityMunicipality: null as PsgcCityMunicipality | null,
  });

  userId = computed(() => this.authService.currentUser()?.id || '');
  walletBalance = computed(() => this.checkoutStore.customerProfile()?.walletBalance ?? 0);
  userName = computed(() => {
    const user = this.authService.currentUser();
    return user ? user.name || `${user.firstName} ${user.lastName}` : '';
  });
  userEmail = linkedSignal(() => this.authService.currentUser()?.email || '');
  userPhone = linkedSignal(() => {
    const user = this.authService.currentUser();
    const fromUser =
      user?.contactNo ||
      ((user as unknown as Record<string, unknown>)?.['contact_no'] as string | undefined) ||
      '';
    const fromStore = this.checkoutStore.userContactNo() || '';
    return fromStore || fromUser;
  });
  userAddress = linkedSignal(() => {
    const addr = this.checkoutStore.shippingAddress();
    if (!addr) return '';
    const parts = [addr.addressLine];
    parts.push(addr.cityMunicipality);
    if (addr.province) parts.push(addr.province);
    parts.push(addr.country?.name || 'Philippines');
    return parts.join(', ');
  });

  userCompany = linkedSignal(() => {
    return this.checkoutStore.customerProfile()?.companyName || '';
  });
  defaultShippingAddressId = computed(
    () => this.checkoutStore.customerProfile()?.defaultShippingAddressId || null
  );
  addressOptions = computed(() =>
    this.checkoutStore.addresses().map(address => ({
      label: this.buildAddressLabel(address),
      value: address,
    }))
  );

  items = signal<CartItem[]>([]);
  private directCheckoutItem = signal<DirectCheckoutItem | null>(null);
  /** Holds the coupon ID to re-select after a failed-payment cancel restores it in the backend. */
  private restoredCouponId = signal<number | null>(null);
  readonly hasCheckoutItems = computed(() => this.items().length > 0);
  private readonly sourceItems = computed(() => {
    const directItem = this.directCheckoutItem();
    if (directItem) {
      return [
        {
          id: 0,
          ...directItem,
          image: getImageUrl(directItem.image),
        },
      ];
    }

    const selectedCartItems = this.cartStore.items().filter(item => item.selected);
    if (selectedCartItems.length > 0) {
      return selectedCartItems.map(item => ({
        id: item.id,
        productId: item.productId,
        categoryId: item.categoryId,
        variationId: item.variationId,
        name: item.name,
        image: getImageUrl(item.imageUrl || ''),
        price: item.price,
        qty: item.quantity,
        specs: item.specs.map(spec => ({ label: spec.label, val: spec.value })),
      }));
    }

    return [];
  });

  constructor() {
    effect(() => {
      const checkoutItems = this.sourceItems();
      const warehouse = this.checkoutStore.selectedWarehouse();

      const updatedItems = checkoutItems.map(i => {
        let warning = '';
        let resolvedPrice = i.price;

        if (warehouse) {
          const variationStock = this.checkoutStore
            .variationStocks()
            .find(v => v.id === i.variationId);

          if (variationStock) {
            if (variationStock.prices && variationStock.prices.length > 0) {
              const whPrice = variationStock.prices.find(p => p.warehouseId === warehouse.id);
              if (whPrice && whPrice.price != null) {
                resolvedPrice = whPrice.price;
              } else {
                const defaultWhPrice =
                  variationStock.prices.find(p => p.warehouse?.isDefault) ?? variationStock.prices[0];
                if (defaultWhPrice && defaultWhPrice.price != null) {
                  resolvedPrice = defaultWhPrice.price;
                }
              }
            } else if (variationStock.srp != null) {
              resolvedPrice = variationStock.srp;
            }

            const stock = variationStock.stocks?.find(s => s.warehouseId === warehouse.id);
            const availableGood = (stock?.good || 0) - (stock?.reserved || 0);

            if (availableGood < i.qty) {
              warning = `Only ${availableGood} available in ${warehouse.name}. reduce quantity,  or select a different warehouse, or wait for restock.`;
            }
          }
        }

        return {
          id: i.id,
          productId: i.productId,
          categoryId: i.categoryId ?? 0,
          variationId: i.variationId,
          name: i.name,
          image: i.image || '',
          price: resolvedPrice,
          qty: i.qty,
          specs: i.specs.map(s => ({ label: s.label, val: s.val })),
          warning: warning,
          stock: 0,
        };
      });

      this.items.set(updatedItems);
    });

    effect(() => {
      const user = this.authService.currentUser();
      if (user) {
        untracked(() => {
          this.checkoutStore.loadAddresses(user.id);
          this.checkoutStore.loadCustomerProfile(user.id);
          this.checkoutStore.loadActiveCoupons();
        });
      }
    });

    effect(() => {
      const addresses = this.checkoutStore.addresses();
      const profile = this.checkoutStore.customerProfile();
      if (addresses.length > 0 && !this.checkoutStore.shippingAddress()) {
        const defaultAddr = addresses.find(a => a.id === profile?.defaultShippingAddressId);
        this.checkoutStore.setShippingAddress(defaultAddr || addresses[0]);
      }
    });

    effect(() => {
      const checkoutItems = this.sourceItems().map(i => ({
        variationId: i.variationId,
        quantity: i.qty,
      }));
      this.checkoutStore.setCartItems(checkoutItems);
    });

    effect(() => {
      const selectedItems = this.sourceItems();
      const itemIds = selectedItems.map(i => i.variationId);

      if (itemIds.length > 0) {
        this.checkoutStore.loadVariationStocks(itemIds);

        this.checkoutStore.loadPickupAvailability(
          selectedItems.map(i => ({
            variationId: i.variationId,
            quantity: i.qty,
          }))
        );
      }
    });
    effect(() => {
      const suggested = this.checkoutStore.suggestedWarehouse();
      const current = this.checkoutStore.selectedWarehouse();
      if (!current && suggested) {
        untracked(() => {
          this.checkoutStore.setSelectedWarehouse(suggested);
        });
      }
    });

    // After a failed-payment cancel, the backend restores the coupon and
    // loadActiveCoupons() re-fetches the list. Once the coupon reappears
    // in the list, re-apply the selected ID so the UI shows it immediately.
    effect(() => {
      const couponIdToRestore = this.restoredCouponId();
      if (!couponIdToRestore) return;

      const coupons = this.checkoutStore.activeCoupons();
      const found = coupons.find(c => c.customerCouponId === couponIdToRestore);
      if (found) {
        untracked(() => {
          this.checkoutStore.setSelectedCouponId(couponIdToRestore);
          this.restoredCouponId.set(null); // clear — job done
        });
      }
    });
  }

  navigateToPreviousPage() {
    this.location.back();
  }

  openInstructions() {
    const order = this.lastOrder();
    const url = order?.paymentUrl || order?.payment_url;
    if (url && isPlatformBrowser(this.platformId)) {
      window.open(url, '_blank');
    }
  }

  copyPaymentCode() {
    const code = this.paymentCode();
    if (!code) return;
    if (isPlatformBrowser(this.platformId) && navigator.clipboard) {
      navigator.clipboard.writeText(code).then(() => {
        this.messageService.add({
          severity: 'success',
          summary: 'Copied!',
          detail: `Payment code ${code} copied to clipboard.`,
          life: 3000,
        });
      });
    } else {
      this.messageService.add({
        severity: 'info',
        summary: 'Payment Code',
        detail: `Your payment code is: ${code}`,
        life: 8000,
      });
    }
  }

  onChangeFulfillment() {
    this.showFulfillmentDialog.set(true);
  }

  onChangePayment() {
    this.showPaymentDialog.set(true);
  }

  onChangePromo() {
    this.showPromoDialog.set(true);
  }

  onSelectCoupon(id: number) {
    const info = this.couponValidationInfo()[id];
    if (info?.isApplicable) {
      this.checkoutStore.setSelectedCouponId(id);
      this.showPromoDialog.set(false);
      this.messageService.add({
        severity: 'success',
        summary: 'Coupon Applied',
        detail: 'The selected coupon was applied to this checkout.',
      });
      return;
    }

    this.messageService.add({
      severity: 'warn',
      summary: 'Coupon Unavailable',
      detail: info?.message || 'This coupon cannot be applied to the current checkout items.',
    });
  }

  onRemoveCoupon() {
    this.checkoutStore.setSelectedCouponId(null);
    this.messageService.add({
      severity: 'info',
      summary: 'Coupon Removed',
      detail: 'The coupon was removed from this checkout.',
    });
  }

  isCouponApplicable(id: number): boolean {
    return this.couponValidationInfo()[id]?.isApplicable ?? false;
  }

  selectAddress(address: Address) {
    this.checkoutStore.setShippingAddress(address);
  }

  isDefaultAddress(address: Address): boolean {
    return this.defaultShippingAddressId() === address.id;
  }

  setAddressAsDefault(address: Address, event?: Event) {
    event?.stopPropagation();
    const userId = this.userId();
    if (!userId || this.isDefaultAddress(address)) return;

    this.checkoutStore.setDefaultShippingAddress({ userId, addressId: address.id });
  }

  selectWarehouse(warehouse: Warehouse) {
    this.checkoutStore.setSelectedWarehouse(warehouse);
    this.showFulfillmentDialog.set(false);
  }

  selectPayment(method: PaymentMethod) {
    this.checkoutStore.setPaymentMethod(method);
    this.showPaymentDialog.set(false);
  }

  onProceed() {
    const selectedWarehouse = this.checkoutStore.selectedWarehouse();
    if (!selectedWarehouse) {
      if (isPlatformBrowser(this.platformId)) {
        this.messageService.add({
          severity: 'warn',
          summary: 'Selection Required',
          detail: 'Please select a fulfillment method and warehouse.',
        });
      }
      return;
    }

    const channel = this.selectedChannel();
    const savedMethod = this.selectedSavedMethod();

    if (!channel && !savedMethod) {
      if (isPlatformBrowser(this.platformId)) {
        this.messageService.add({
          severity: 'warn',
          summary: 'Payment Method Required',
          detail: 'Please select a specific payment channel to proceed.',
        });
      }
      return;
    }

    const isWallet = channel?.type === PaymentMethodType.PENTACORE_WALLET;
    const isDirectCheckout = !!this.directCheckoutItem();

    let payload: CustomerOrderCreateRequest;

    if (savedMethod) {
      payload = {
        warehouseId: selectedWarehouse.id,
        shippingAddress: this.userAddress(),
        shippingMethod: this.checkoutStore.fulfillmentMethod(),
        items: this.items().map(i => ({
          variationId: i.variationId,
          quantity: i.qty,
        })),
        customerEmail: this.userEmail() || undefined,
        customerPhone: this.userPhone() || undefined,
        customerPaymentMethodId: savedMethod.id,
        customerCouponId: this.checkoutStore.selectedCustomerCouponId() || undefined,
        isDirectCheckout,
      };
    } else {
      payload = {
        warehouseId: selectedWarehouse.id,
        shippingAddress: this.userAddress(),
        shippingMethod: this.checkoutStore.fulfillmentMethod(),
        items: this.items().map(i => ({
          variationId: i.variationId,
          quantity: i.qty,
        })),
        customerEmail: this.userEmail() || undefined,
        customerPhone: this.userPhone() || undefined,
        paymentMethodType: channel!.type,
        ...(isWallet ? {} : { channelCode: channel!.code }),
        customerCouponId: this.checkoutStore.selectedCustomerCouponId() || undefined,
        isDirectCheckout,
      };
    }

    const currentCompany = this.checkoutStore.customerProfile()?.companyName;
    const currentPhone =
      this.checkoutStore.userContactNo() ||
      this.authService.currentUser()?.contactNo ||
      ((this.authService.currentUser() as unknown as Record<string, unknown>)?.['contact_no'] as
        | string
        | undefined);

    const profileUpdatePayload: Partial<UpdateCustomerRequest> = {};
    let shouldUpdateProfile = false;

    if (this.userPhone() && this.userPhone() !== currentPhone) {
      profileUpdatePayload.contactNo = this.userPhone();
      shouldUpdateProfile = true;
    }

    if (this.userCompany() !== currentCompany) {
      profileUpdatePayload.companyName = this.userCompany() || null;
      shouldUpdateProfile = true;
    }

    this.confirmationService.confirm({
      header: 'Confirm Purchase',
      message: `Place this order for Php ${this.total().toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} using ${this.getSelectedPaymentLabel()}?`,
      icon: 'pi pi-credit-card',
      acceptLabel: 'Place Order',
      acceptButtonProps: { severity: 'primary' },
      rejectButtonProps: { label: 'Review Order', severity: 'secondary', text: true },
      accept: () => {
        // Snapshot the current selections so they can be restored if Xendit
        // redirects back with a failure or cancel status.
        if (isPlatformBrowser(this.platformId)) {
          this.saveCheckoutPreferences();
        }
        if (shouldUpdateProfile && this.userId()) {
          this.authService
            .updateProfile(this.userId(), profileUpdatePayload as UpdateCustomerRequest)
            .subscribe({
              next: () => this.checkoutStore.placeOrder(payload),
              error: err => {
                console.error('Failed to update profile before order', err);
                this.checkoutStore.placeOrder(payload);
              },
            });
        } else {
          this.checkoutStore.placeOrder(payload);
        }
      },
    });
  }

  resetCheckoutStatus() {
    this.clearCheckoutPreferences();
    this.checkoutStatus.set(null);
    this.orderId.set(null);
    // Strip the ?status=success URL from history, then replace the entry with
    // /account/orders so the confirmation screen cannot be reached via back button.
    this.location.replaceState('/checkout');
    void this.router.navigate(['/account/orders'], { replaceUrl: true });
  }

  dismissFailureModal() {
    this.checkoutStatus.set(null);
    this.orderId.set(null);
    this.location.replaceState('/checkout');
  }

  private saveCheckoutPreferences(): void {
    try {
      const prefs = {
        couponId: this.checkoutStore.selectedCustomerCouponId(),
        fulfillmentMethod: this.checkoutStore.fulfillmentMethod(),
        paymentType: this.selectedPaymentType(),
        channelCode: this.selectedChannel()?.code ?? null,
        savedMethodId: this.selectedSavedMethod()?.id ?? null,
        directCheckoutItem: this.directCheckoutItem(),
      };
      sessionStorage.setItem('pentacore_checkout_prefs', JSON.stringify(prefs));
    } catch {
      // sessionStorage may be unavailable in some environments; fail silently.
    }
  }

  private restoreCheckoutPreferences(): void {
    try {
      const raw = sessionStorage.getItem('pentacore_checkout_prefs');
      if (!raw) return;

      const prefs = JSON.parse(raw) as {
        couponId: number | null;
        fulfillmentMethod: DeliveryMethod | null;
        paymentType: PaymentMethodType | 'SAVED' | null;
        channelCode: string | null;
        savedMethodId: number | null;
        directCheckoutItem?: DirectCheckoutItem | null;
      };

      // Lock the fulfillment method BEFORE applying so that the async
      // loadCustomerProfile response cannot overwrite the restored value.
      this.checkoutStore.lockFulfillmentMethod();

      if (prefs.directCheckoutItem) {
        this.directCheckoutItem.set(prefs.directCheckoutItem);
      }
      if (prefs.couponId) {
        this.checkoutStore.setSelectedCouponId(prefs.couponId);
        this.restoredCouponId.set(prefs.couponId);
      }
      if (prefs.fulfillmentMethod) {
        this.checkoutStore.setFulfillmentMethod(prefs.fulfillmentMethod);
      }
      if (prefs.paymentType === 'SAVED' && prefs.savedMethodId) {
        this.selectedPaymentType.set('SAVED');
        this.selectedSavedMethod.set({ id: prefs.savedMethodId } as CustomerPaymentMethodDto);
      } else if (prefs.paymentType) {
        this.selectedPaymentType.set(prefs.paymentType as PaymentMethodType);
        if (prefs.channelCode) {
          for (const group of this.paymentGroups) {
            const channel = group.channels.find(c => c.code === prefs.channelCode);
            if (channel) {
              this.selectedChannel.set(channel);
              break;
            }
          }
        }
      }
    } catch (e) {
      console.error('Failed to restore checkout preferences', e);
    }
  }

  private clearCheckoutPreferences(): void {
    if (isPlatformBrowser(this.platformId)) {
      sessionStorage.removeItem('pentacore_checkout_prefs');
    }
  }

  // --- New Address Form Methods ---

  openNewAddressForm() {
    this.showNewAddressForm.set(true);
    this.loadProvinces();
    this.loadAllCities();
  }

  closeNewAddressForm() {
    this.showNewAddressForm.set(false);
    this.addressFormAttempted.set(false);
    this.setNewAddressAsDefault.set(true);
    this.newAddress.set({
      addressLine: '',
      province: null,
      cityMunicipality: null,
    });
    this.citiesMunicipalities.set([]);
  }

  private loadProvinces() {
    this.isLoadingProvinces.set(true);
    this.addressApi.getProvinces().subscribe({
      next: data => {
        this.provinces.set(data);
        this.isLoadingProvinces.set(false);
      },
      error: () => {
        this.isLoadingProvinces.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Address Data Unavailable',
          detail: 'Unable to load the province list right now.',
        });
      },
    });
  }

  private loadAllCities() {
    this.isLoadingCities.set(true);
    this.addressApi.getCitiesMunicipalities().subscribe({
      next: data => {
        this.citiesMunicipalities.set(data);
        this.isLoadingCities.set(false);
      },
      error: () => {
        this.isLoadingCities.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Address Data Unavailable',
          detail: 'Unable to load the city and municipality list right now.',
        });
      },
    });
  }

  onProvinceChange(province: Psgc | null) {
    const current = this.newAddress();
    this.newAddress.set({ ...current, province, cityMunicipality: null });

    if (province) {
      this.isLoadingCities.set(true);
      this.addressApi.getCitiesMunicipalities(province.code).subscribe({
        next: data => {
          this.citiesMunicipalities.set(data);
          this.isLoadingCities.set(false);
        },
        error: () => {
          this.isLoadingCities.set(false);
          this.messageService.add({
            severity: 'error',
            summary: 'Address Data Unavailable',
            detail: 'Unable to load cities for the selected province.',
          });
        },
      });
    } else {
      this.loadAllCities();
    }
  }

  onCityChange(city: PsgcCityMunicipality | null) {
    const current = this.newAddress();
    let nextProvince = current.province;

    if (city && !nextProvince && city.province) {
      const match = this.provinces().find(p => p.name === city.province);
      if (match) {
        nextProvince = match;
      }
    }

    this.newAddress.set({
      ...current,
      cityMunicipality: city,
      province: nextProvince,
    });
  }

  updateNewAddressField(field: 'addressLine', value: string) {
    this.newAddress.update(addr => ({ ...addr, [field]: value }));
  }

  isAddressLineInvalid(): boolean {
    return this.addressFormAttempted() && !this.newAddress().addressLine.trim();
  }

  isCityMunicipalityInvalid(): boolean {
    return this.addressFormAttempted() && !this.newAddress().cityMunicipality;
  }

  get canSaveAddress(): boolean {
    const addr = this.newAddress();
    return !!(addr.addressLine && addr.cityMunicipality);
  }

  saveNewAddress() {
    const userId = this.userId();
    const addr = this.newAddress();
    this.addressFormAttempted.set(true);
    if (!userId || !addr.addressLine.trim() || !addr.cityMunicipality) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Address Incomplete',
        detail: 'Enter the required address details before saving.',
      });
      return;
    }

    this.checkoutStore.createAddress({
      userId,
      address: {
        addressLine: addr.addressLine,
        province: addr.province?.name,
        provinceCode: addr.province?.code,
        cityMunicipality: addr.cityMunicipality.name,
        cityMunicipalityCode: addr.cityMunicipality.code,
        countryId: 1,
      },
      setAsDefault: this.setNewAddressAsDefault(),
    });
    this.closeNewAddressForm();
  }

  private buildAddressLabel(address: Address): string {
    const parts = [address.addressLine];
    parts.push(address.cityMunicipality);
    if (address.province) parts.push(address.province);
    parts.push(address.country?.name || 'Philippines');
    return parts.join(', ');
  }

  private captureDirectCheckoutItem(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    const navigation = this.router.getCurrentNavigation();
    const fromNavigation = navigation?.extras.state?.['directCheckoutItem'] as
      | DirectCheckoutItem
      | undefined;

    let fromHistory: DirectCheckoutItem | undefined;
    if (isPlatformBrowser(this.platformId)) {
      fromHistory = history.state?.['directCheckoutItem'] as DirectCheckoutItem | undefined;
    }

    this.directCheckoutItem.set(fromNavigation ?? fromHistory ?? null);
  }

  private cleanupStaleDialogState(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    // If we are currently showing a status modal (success/failure/cancel),
    // do NOT cleanup the dialog masks as it will remove the active modal's backdrop.
    if (this.statusVisible()) return;

    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
    document.documentElement.classList.remove('p-overflow-hidden');
    document.body.classList.remove('p-overflow-hidden');
    document.querySelectorAll('.p-dialog-mask').forEach(element => element.remove());
  }

  private autoCancelFailedCheckoutOrder(orderId: string, status: 'failure' | 'cancel'): void {
    if (!orderId || this.autoCancelledFailureOrders.has(orderId)) {
      return;
    }

    this.autoCancelledFailureOrders.add(orderId);
    this.ordersApi.cancelOrderRequest(orderId).subscribe({
      next: () => {
        if (isPlatformBrowser(this.platformId)) {
          this.messageService.add({
            severity: 'info',
            summary: status === 'cancel' ? 'Order Cancelled' : 'Payment Failed',
            detail:
              status === 'cancel'
                ? 'Your unpaid order was cancelled automatically.'
                : 'Your unpaid order was cancelled automatically after the failed payment.',
          });
        }
        // The backend restores the coupon when it cancels an unpaid order,
        // so we need to refresh the active coupons list to show it again.
        this.checkoutStore.loadActiveCoupons();
      },
      error: () => {
        // Allow retry if user refreshes and backend cancellation temporarily fails.
        this.autoCancelledFailureOrders.delete(orderId);
      },
    });
  }

  private validationTimer: ReturnType<typeof setTimeout> | undefined;

  private validateSuccessfulCheckout(orderId: string, attempts = 0): void {
    if (this.validationTimer) {
      clearTimeout(this.validationTimer);
    }

    this.ordersApi.getOrder(orderId).subscribe({
      next: response => {
        const order = this.extractOrderPayload(response);
        this.lastOrder.set(order);

        const isDeferred =
          order?.paymentMethodType === PaymentMethodType.OVER_THE_COUNTER ||
          order?.paymentMethodType === PaymentMethodType.VIRTUAL_ACCOUNT;

        if (order && this.isOrderPaymentConfirmed(order)) {
          // Webhook has already landed and payment is confirmed.
          if (this.authService.isLoggedIn()) {
            this.cartStore.loadItems();
          }
          this.clearCheckoutPreferences();
          // Stop any awaiting_payment polling if we were in that state
          if (this.awaitingPaymentPollTimer) {
            clearTimeout(this.awaitingPaymentPollTimer);
            this.awaitingPaymentPollTimer = null;
          }
          void this.router.navigate([`/account/orders/${orderId}/details`], {
            queryParams: { paymentSuccess: 'true' },
            replaceUrl: true,
          });
        } else if (order && isDeferred) {
          // OTC / VA: show the code and poll in the background for the webhook.
          this.clearCheckoutPreferences();
          if (this.authService.isLoggedIn()) {
            // Cart was already cleared by the backend at order-creation time.
            this.cartStore.loadItems();
          }
          this.checkoutStatus.set('awaiting_payment');
          this.pollForPaymentConfirmation(orderId);
        } else if (attempts < 9) {
          // Poll up to 10 times (20 seconds total) for e-wallet webhook.
          this.validationTimer = setTimeout(() => {
            this.validateSuccessfulCheckout(orderId, attempts + 1);
          }, 2000);
        } else {
          // Backend never confirmed — treat as unconfirmed and show failure.
          this.checkoutStatus.set('failure');
          if (orderId) {
            this.autoCancelFailedCheckoutOrder(orderId, 'failure');
          }
          if (isPlatformBrowser(this.platformId)) {
            this.restoreCheckoutPreferences();
          }
        }
      },
      error: () => {
        if (attempts < 9) {
          this.validationTimer = setTimeout(() => {
            this.validateSuccessfulCheckout(orderId, attempts + 1);
          }, 2000);
        } else {
          this.checkoutStatus.set('failure');
          if (isPlatformBrowser(this.platformId)) {
            this.restoreCheckoutPreferences();
          }
        }
      },
    });
  }

  /**
   * After showing the payment code to the user, polls the backend every 10 seconds
   * to check if the Xendit webhook has arrived and the payment has been confirmed.
   * Transitions to 'success' when confirmed.
   */
  private pollForPaymentConfirmation(orderId: string): void {
    if (this.awaitingPaymentPollTimer) {
      clearTimeout(this.awaitingPaymentPollTimer);
    }
    this.awaitingPaymentPollTimer = setTimeout(() => {
      this.ordersApi.getOrder(orderId).subscribe({
        next: response => {
          const order = this.extractOrderPayload(response);
          if (order) this.lastOrder.set(order);
          if (order && this.isOrderPaymentConfirmed(order)) {
            this.awaitingPaymentPollTimer = null;
            if (this.authService.isLoggedIn()) {
              this.cartStore.loadItems();
            }
            void this.router.navigate([`/account/orders/${orderId}/details`], {
              queryParams: { paymentSuccess: 'true' },
              replaceUrl: true,
            });
          } else {
            // Continue polling — the customer may still be at the counter.
            this.pollForPaymentConfirmation(orderId);
          }
        },
        error: () => {
          // Retry silently on network error.
          this.pollForPaymentConfirmation(orderId);
        },
      });
    }, 10_000); // poll every 10 seconds
  }

  private extractOrderPayload(input: unknown): CustomerOrder | null {
    if (!input || typeof input !== 'object') {
      return null;
    }

    const source = input as Record<string, unknown>;
    const payload = (source['data'] as CustomerOrder | undefined) ?? (input as CustomerOrder);
    return payload ?? null;
  }

  private isOrderPaymentConfirmed(order: CustomerOrder): boolean {
    const raw = order as unknown as Record<string, unknown>;
    const isPaymentApproved = Boolean(raw['isPaymentApproved'] ?? raw['is_payment_approved']);
    const paymentApprovals = (raw['paymentApprovals'] ?? raw['payment_approvals']) as
      | unknown[]
      | undefined;

    if (isPaymentApproved) {
      return true;
    }

    if (Array.isArray(paymentApprovals) && paymentApprovals.length > 0) {
      return true;
    }

    return (
      order.status !== CustomerOrderStatus.PENDING_PAYMENT &&
      order.status !== CustomerOrderStatus.PENDING
    );
  }

  private getSelectedPaymentLabel(): string {
    const saved = this.selectedSavedMethod();
    if (saved) return saved.displayName;
    const channel = this.selectedChannel();
    if (!channel) return 'the selected payment method';
    return channel.type === PaymentMethodType.PENTACORE_WALLET
      ? 'your wallet balance'
      : channel.label;
  }

  getSavedMethodIcon(method: CustomerPaymentMethodDto): string {
    return getPaymentMethodIcon(method.channelCode);
  }

  getChannelIcon(ch: XenditPaymentChannel): string {
    return getPaymentMethodIcon(ch.icon);
  }
  getApplicabilityText(coupon: CustomerCouponWithDetails): string {
    if (coupon.products && coupon.products.length > 0) {
      const names = coupon.products
        .slice(0, 2)
        .map(p => p.name)
        .join(', ');
      const more = coupon.products.length > 2 ? ` & ${coupon.products.length - 2} more` : '';
      return `Applicable to: ${names}${more}`;
    }
    if (coupon.categories && coupon.categories.length > 0) {
      const names = coupon.categories
        .slice(0, 2)
        .map(c => c.name)
        .join(', ');
      const more = coupon.categories.length > 2 ? ` & ${coupon.categories.length - 2} more` : '';
      return `Applicable to: ${names}${more}`;
    }
    return 'Applicable to all products';
  }
}
