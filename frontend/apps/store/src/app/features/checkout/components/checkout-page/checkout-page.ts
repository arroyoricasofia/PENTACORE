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
import { DividerModule } from 'primeng/divider';
import { TooltipModule } from 'primeng/tooltip';
import { InputTextModule } from 'primeng/inputtext';
import { ImageModule } from 'primeng/image';
import { CartStore } from '@cart-store';
import { CheckoutStore } from '../../store/checkout.store';
import { AuthService } from '../../../../core/services/auth-service';
import {
  Address,
  CustomerOrder,
  CustomerCouponWithDetails,
  CustomerOrderStatus,
  CustomerProductDiscount,
  DeliveryMethod,
  PaymentMethod,
  PaymentMethodType,
  Variation,
} from '@pentacore/models';

type VariationWithCustomerDiscounts = Variation & {
  customerProductDiscounts?: CustomerProductDiscount[] | CustomerProductDiscount | null;
};
import { CustomerOrderCreateRequest, UpdateCustomerRequest } from '@pentacore/validators';
import { isValidPhoneNumber } from '../../../../shared/validators/phone.validator';
import { OrdersApiService } from '../../../orders/services/orders-api.service';
import { getImageUrl } from '../../../../core/services/get-image-url';
import { getPaymentMethodIcon } from '../../../../shared/utils/payment';
import { CouponSelect, CouponValidationDetails } from '../coupon-select/coupon-select';
import { OrderStatusDialogue } from '../order-status-dialogue/order-status-dialogue';
import { FulfillmentSelectDialogue } from '../fulfillment-select-dialogue/fulfillment-select-dialogue';
import { AddressSelectDialogue } from '../address-select-dialogue/address-select-dialogue';
import { AddressFormDialogue } from '../address-form-dialogue/address-form-dialogue';
import { WalletCashInPage } from '../../../wallet/components/wallet-cash-in-page/wallet-cash-in-page';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import { FormatMeasurementPipe } from '../../../../shared/pipes/format-measurement.pipe';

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
  measurement?: string | null;
  increment?: number | null;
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
  measurement?: string | null;
  increment?: number | null;
}

export interface FulfillmentMethod {
  id: string;
  method: string;
  charge: number;
}

@Component({
  selector: 'app-checkout-page',
  standalone: true,
  imports: [
    CommonModule,
    ButtonModule,
    FormsModule,
    DividerModule,
    TooltipModule,
    InputTextModule,
    NgOptimizedImage,
    RouterModule,
    FulfillmentSelectDialogue,
    AddressSelectDialogue,
    AddressFormDialogue,
    CouponSelect,
    OrderStatusDialogue,
    WalletCashInPage,
    ImageModule,
    FormatMeasurementPipe,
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
  protected brandThemeService = inject(BrandThemeService);

  checkoutStatus = signal<
    'verifying' | 'awaiting_payment' | 'success' | 'failure' | 'cancel' | null
  >(null);
  orderId = signal<string | null>(null);
  statusVisible = computed(() => this.checkoutStatus() !== null);
  private readonly autoCancelledFailureOrders = new Set<string>();
  private awaitingPaymentPollTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    this.titleService.setTitle(`Checkout | ${this.brandThemeService.companyName()}`);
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

  protected cartStore = inject(CartStore);
  protected checkoutStore = inject(CheckoutStore);
  private ordersApi = inject(OrdersApiService);
  lastOrder = signal<CustomerOrder | null>(null);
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

  private calculateApplicableSubtotal(
    coupon: CustomerCouponWithDetails,
    cartItems: CartItem[],
    subtotal: number
  ): number {
    const hasProducts = coupon.products && coupon.products.length > 0;
    const hasCategories = coupon.categories && coupon.categories.length > 0;

    if (hasProducts) {
      const couponProductIds = (coupon.products || []).map(p => p.id);
      return cartItems
        .filter(item => couponProductIds.includes(item.productId))
        .reduce((sum, item) => sum + item.price * item.qty, 0);
    } else if (hasCategories) {
      const couponCategoryIds = (coupon.categories || []).map(cat => cat.id);
      return cartItems
        .filter(item => couponCategoryIds.includes(item.categoryId))
        .reduce((sum, item) => sum + item.price * item.qty, 0);
    }

    return subtotal;
  }

  private computeCouponDiscountAmount(
    coupon: CustomerCouponWithDetails,
    applicableSubtotal: number
  ): number {
    if (applicableSubtotal <= 0) return 0;

    const minPurchase = Number(coupon.minimumPurchaseAmount || 0);
    if (applicableSubtotal < minPurchase) return 0;

    let discount: number;
    if (coupon.isPercentage) {
      const rawPct = Number(coupon.rawDiscountValue || 0);
      const percentage = rawPct > 0 && rawPct <= 1 ? rawPct * 100 : rawPct;
      discount = applicableSubtotal * (percentage / 100);
    } else {
      discount = Math.min(Number(coupon.rawDiscountValue || 0), applicableSubtotal);
    }

    if (coupon.maximumDiscount) {
      const maxDiscount = Number(coupon.maximumDiscount);
      if (discount > maxDiscount) {
        discount = maxDiscount;
      }
    }

    if (discount > applicableSubtotal) {
      discount = applicableSubtotal;
    }

    return Number(discount.toFixed(2));
  }

  couponValidationInfo = computed(() => {
    const coupons = this.checkoutStore.activeCoupons();
    const subtotal = this.subtotal();
    const cartItems = this.items();

    return coupons.reduce(
      (acc, c) => {
        const minPurchase = Number(c.minimumPurchaseAmount || 0);
        const hasProducts = c.products && c.products.length > 0;
        const hasCategories = c.categories && c.categories.length > 0;

        const applicableSubtotal = this.calculateApplicableSubtotal(c, cartItems, subtotal);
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
        const canApply = isApplicable && meetsMinPurchase;
        const discountAmount = canApply ? this.computeCouponDiscountAmount(c, applicableSubtotal) : 0;

        acc[c.customerCouponId] = {
          isApplicable: canApply,
          amountNeeded,
          discountAmount,
          message: isApplicable
            ? meetsMinPurchase
              ? ''
              : `Add ₱${amountNeeded.toLocaleString(undefined, { minimumFractionDigits: 2 })} more eligible items to use this coupon`
            : reason,
        };
        return acc;
      },
      {} as Record<number, CouponValidationDetails>
    );
  });

  bestApplicableCoupon = computed<CustomerCouponWithDetails | null>(() => {
    const coupons = this.checkoutStore.activeCoupons();
    const validationInfo = this.couponValidationInfo();

    const applicableCoupons = coupons.filter(c => {
      const info = validationInfo[c.customerCouponId];
      return info?.isApplicable && (info.discountAmount ?? 0) > 0;
    });

    if (applicableCoupons.length === 0) {
      return null;
    }

    return applicableCoupons.slice().sort((a, b) => {
      const discountA = validationInfo[a.customerCouponId]?.discountAmount ?? 0;
      const discountB = validationInfo[b.customerCouponId]?.discountAmount ?? 0;

      // Primary: Highest discount amount
      if (discountB !== discountA) {
        return discountB - discountA;
      }

      // Secondary: Earliest expiration date (validityEnd ascending)
      const expiryA = a.validityEnd ? new Date(a.validityEnd).getTime() : Infinity;
      const expiryB = b.validityEnd ? new Date(b.validityEnd).getTime() : Infinity;
      if (expiryA !== expiryB) {
        return expiryA - expiryB;
      }

      // Tertiary: Customer coupon ID ascending
      return a.customerCouponId - b.customerCouponId;
    })[0];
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
    const info = this.couponValidationInfo()[coupon.customerCouponId];
    return info?.isApplicable ? (info.discountAmount ?? 0) : 0;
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
      charge: method === DeliveryMethod.PICKUP ? 0 : this.checkoutStore.shippingFee(),
    };
  });

  total = computed(() => {
    return this.subtotal() - this.discountAmount() + this.vatAmount() + this.fulfillment().charge;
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

  getWarehouseStatusClass(
    item: ReturnType<typeof this.checkoutStore.warehousesWithStockStatus>[number]
  ): string {
    if (item.isFullyStocked) return 'status-ok';
    if (item.requiresBackorder && !item.hasRestrictedItems) return 'status-backorder';
    if (item.hasRestrictedItems) return 'status-restricted';
    if (item.isUnavailable) return 'status-none';
    return 'status-partial';
  }

  validationMessage = computed(() => {
    if (this.checkoutStore.isSavingAddress())
      return 'Please wait while your address is being saved.';
    if (!this.userEmail()?.trim()) return 'Please provide an email address.';
    const phone = this.userPhone()?.trim();
    if (!phone) return 'Please provide a phone number.';
    if (!isValidPhoneNumber(phone)) {
      return 'Please enter a valid phone number.';
    }
    if (!this.userAddress()?.trim()) return 'Please enter a shipping address.';
    if (
      this.checkoutStore.fulfillmentMethod() === DeliveryMethod.PICKUP &&
      !this.checkoutStore.selectedWarehouse()
    ) {
      return 'Please select a warehouse for pickup.';
    }
    if (
      this.checkoutStore.fulfillmentMethod() === DeliveryMethod.PICKUP &&
      (this.selectedWarehouseStatus()?.hasRestrictedItems || this.selectedWarehouseStatus()?.isUnavailable)
    ) {
      return 'The selected warehouse cannot fulfill your order for pickup. Please choose a different warehouse branch.';
    }
    if (
      this.selectedPrimaryMethod() === 'PENTACORE_WALLET' &&
      !this.isWalletBalanceSufficient()
    ) {
      return `Insufficient E-Wallet balance (Short by ₱${this.walletDeficitAmount().toFixed(2)}). Please top up or select Manual Payment.`;
    }
    return null;
  });

  isPhoneInvalid = computed(() => {
    const phone = this.userPhone()?.trim();
    return !!(phone && !isValidPhoneNumber(phone));
  });

  isCheckoutIncomplete = computed(() => !!this.validationMessage());

  switchToDelivery(): void {
    this.checkoutStore.setFulfillmentMethod(DeliveryMethod.DELIVERY);
  }

  navigateToWalletTopUp(): void {
    void this.router.navigate(['/account/wallet']);
  }

  selectedPrimaryMethod = signal<'BANK_TRANSFER' | 'PENTACORE_WALLET'>('BANK_TRANSFER');
  selectedBankChannel = signal<'BPI' | 'BDO'>('BPI');
  showCashInModal = signal(false);

  bpiLogoUrl = computed(() => getPaymentMethodIcon('bpi'));
  bdoLogoUrl = computed(() => getPaymentMethodIcon('bdo'));

  isWalletBalanceSufficient = computed(() => {
    return this.walletBalance() >= this.total();
  });

  walletDeficitAmount = computed(() => {
    const diff = this.total() - this.walletBalance();
    return diff > 0 ? diff : 0;
  });

  onCashInCompleted(): void {
    if (this.userId()) {
      this.checkoutStore.loadCustomerProfile(this.userId());
    }
  }

  showFulfillmentDialog = signal(false);
  showPromoDialog = signal(false);

  showAddressSelectDialog = signal(false);
  showAddressFormDialog = signal(false);
  editingAddress = signal<Address | null>(null);

  openAddressSelect(): void {
    this.showAddressSelectDialog.set(true);
  }

  onAddNewAddress(): void {
    this.editingAddress.set(null);
    this.showAddressFormDialog.set(true);
  }

  onEditActiveAddress(address: Address, event?: Event): void {
    event?.stopPropagation();
    this.editingAddress.set(address);
    this.showAddressFormDialog.set(true);
  }

  onEditAddressFromSelect(address: Address): void {
    this.showAddressSelectDialog.set(false);
    this.editingAddress.set(address);
    this.showAddressFormDialog.set(true);
  }

  onAddNewAddressFromSelect(): void {
    this.showAddressSelectDialog.set(false);
    this.editingAddress.set(null);
    this.showAddressFormDialog.set(true);
  }

  userId = computed(() => this.authService.currentUser()?.id || '');
  walletBalance = computed(() => this.checkoutStore.customerProfile()?.walletBalance ?? 0);
  userName = computed(() => {
    const user = this.authService.currentUser();
    return user ? user.name || `${user.firstName} ${user.lastName}` : '';
  });
  userEmail = linkedSignal<string, string>({
    source: () => this.authService.currentUser()?.email || '',
    computation: (sourceValue, previous) => {
      if (previous && previous.value && !sourceValue) {
        return previous.value;
      }
      return sourceValue || previous?.value || '';
    },
  });

  userPhone = linkedSignal<string, string>({
    source: () => {
      const user = this.authService.currentUser();
      const fromUser =
        user?.contactNo ||
        ((user as unknown as Record<string, unknown>)?.['contact_no'] as string | undefined) ||
        '';
      const fromStore = this.checkoutStore.userContactNo() || '';
      return fromStore || fromUser || '';
    },
    computation: (sourceValue, previous) => {
      if (previous && previous.value && !sourceValue) {
        return previous.value;
      }
      return sourceValue || previous?.value || '';
    },
  });

  formatFullAddress(address?: Address | null): string {
    if (!address) return '';
    const parts: string[] = [];

    const street = address.street?.trim();
    const addressLine = address.addressLine?.trim();
    const barangay = address.barangay?.trim();
    const city = address.cityMunicipality?.trim();
    const province = address.province?.trim();
    const postal = address.postalCode ? String(address.postalCode).trim() : '';
    const country = address.country?.name?.trim() || 'Philippines';

    if (addressLine) {
      parts.push(addressLine);
    }
    if (street && (!addressLine || !addressLine.toLowerCase().includes(street.toLowerCase()))) {
      parts.push(street);
    }
    if (barangay && (!addressLine || !addressLine.toLowerCase().includes(barangay.toLowerCase()))) {
      parts.push(barangay);
    }
    if (city) {
      parts.push(city);
    }
    if (province && (!city || !city.toLowerCase().includes(province.toLowerCase()))) {
      parts.push(province);
    }
    if (postal) {
      parts.push(postal);
    }
    if (country) {
      parts.push(country);
    }

    return parts.filter(Boolean).join(', ');
  }

  formatAddressDetails(addr: Address): string {
    const parts: string[] = [];
    if (addr.barangay) parts.push(addr.barangay);
    if (addr.cityMunicipality) parts.push(addr.cityMunicipality);
    if (
      addr.province &&
      (!addr.cityMunicipality || !addr.cityMunicipality.toLowerCase().includes(addr.province.toLowerCase()))
    ) {
      parts.push(addr.province);
    }
    if (addr.postalCode) parts.push(addr.postalCode);
    return parts.filter(Boolean).join(', ');
  }

  userAddress = linkedSignal(() => {
    const addr = this.checkoutStore.shippingAddress();
    return this.formatFullAddress(addr);
  });

  userCompany = linkedSignal<string, string>({
    source: () => {
      const fromStore = this.checkoutStore.customerProfile()?.companyName;
      const user = this.authService.currentUser();
      const userProfile = user?.customerProfile as (Record<string, unknown> | undefined);
      const fromUser =
        (userProfile?.['companyName'] as string | undefined) ||
        (userProfile?.['company_name'] as string | undefined) ||
        (user as unknown as Record<string, unknown>)?.['companyName'] as string ||
        (user as unknown as Record<string, unknown>)?.['company_name'] as string ||
        '';
      return fromStore || fromUser || '';
    },
    computation: (sourceValue, previous) => {
      if (previous && previous.value && !sourceValue) {
        return previous.value;
      }
      return sourceValue || previous?.value || '';
    },
  });
  defaultShippingAddressId = computed(
    () => this.checkoutStore.customerProfile()?.defaultShippingAddressId || null
  );

  items = signal<CartItem[]>([]);
  private directCheckoutItem = signal<DirectCheckoutItem | null>(null);
  /** Holds the coupon ID to re-select after a failed-payment cancel restores it in the backend. */
  private restoredCouponId = signal<number | null>(null);
  userCouponPreference = signal<{
    mode: 'auto' | 'manual' | 'removed';
    couponId?: number | null;
  }>({ mode: 'auto' });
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
        categoryId: item.categoryId || 0,
        variationId: item.variationId,
        name: item.name,
        image: getImageUrl(item.imageUrl || ''),
        price: item.price,
        qty: item.quantity,
        specs: item.specs.map(spec => ({ label: spec.label, val: spec.value })),
        measurement: item.measurement,
        increment: item.increment,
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
            const vWithDiscounts = variationStock as VariationWithCustomerDiscounts;
            const rawDiscounts = vWithDiscounts.customerProductDiscounts;
            const activeDiscount = Array.isArray(rawDiscounts)
              ? rawDiscounts.find(
                  (d: CustomerProductDiscount) =>
                    d.status === 'APPROVED' || d.status === 'PENDING_ADJUSTMENT'
                )
              : rawDiscounts;

            if (
              activeDiscount &&
              (activeDiscount.status === 'APPROVED' ||
                activeDiscount.status === 'PENDING_ADJUSTMENT') &&
              activeDiscount.price != null
            ) {
              resolvedPrice = Number(activeDiscount.price);
            } else if (variationStock.prices && variationStock.prices.length > 0) {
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
          measurement: i.measurement,
          increment: i.increment,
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
    let initialWarehouseInitialized = false;
    effect(() => {
      // Wait specifically for pickupAvailability — it is the authoritative source
      // for checkout warehouse selection and guaranteed to have the same IDs
      // as what the fulfillment dialog shows.
      const pickupData = this.checkoutStore.pickupAvailability();
      if (pickupData.length === 0 || initialWarehouseInitialized) return;

      const targetWarehouseId =
        this.route.snapshot.queryParams['warehouseId'] || this.cartStore.selectedWarehouseId();

      untracked(() => {
        const current = this.checkoutStore.selectedWarehouse();
        if (current) {
          initialWarehouseInitialized = true;
          return;
        }

        const suggested = this.checkoutStore.suggestedWarehouse();

        // Prefer the warehouse the user selected in the cart
        if (targetWarehouseId) {
          const cartWarehouse = pickupData.find(
            p => String(p.warehouse?.id) === String(targetWarehouseId)
          )?.warehouse;
          if (cartWarehouse) {
            this.checkoutStore.setSelectedWarehouse(cartWarehouse);
            initialWarehouseInitialized = true;
            return;
          }
        }

        // Fallback: auto-suggested (default / best-stocked) warehouse
        if (suggested) {
          this.checkoutStore.setSelectedWarehouse(suggested);
          initialWarehouseInitialized = true;
        }
      });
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
          this.userCouponPreference.set({ mode: 'manual', couponId: couponIdToRestore });
          this.restoredCouponId.set(null); // clear — job done
        });
      }
    });

    // Auto-apply the best usable coupon by default if the user hasn't explicitly chosen or removed one.
    effect(() => {
      const pref = this.userCouponPreference();
      const best = this.bestApplicableCoupon();
      const currentSelectedId = this.checkoutStore.selectedCustomerCouponId();
      const validation = this.couponValidationInfo();
      const restored = this.restoredCouponId();

      // If returning from failed payment and awaiting coupon restoration, do not intervene.
      if (restored) return;

      untracked(() => {
        if (pref.mode === 'auto') {
          if (best && currentSelectedId !== best.customerCouponId) {
            this.checkoutStore.setSelectedCouponId(best.customerCouponId);
          } else if (!best && currentSelectedId !== null) {
            this.checkoutStore.setSelectedCouponId(null);
          }
        } else if (pref.mode === 'manual' && pref.couponId) {
          // If the user's manually chosen coupon is no longer applicable (e.g. cart items changed),
          // fallback to auto mode to apply the best eligible coupon, or clear if none eligible.
          const isStillApplicable = validation[pref.couponId]?.isApplicable ?? false;
          if (!isStillApplicable) {
            this.userCouponPreference.set({ mode: 'auto' });
            if (best) {
              this.checkoutStore.setSelectedCouponId(best.customerCouponId);
              this.messageService.add({
                severity: 'info',
                summary: 'Coupon Updated',
                detail:
                  'Your previous coupon was no longer eligible for these items. Best available coupon applied.',
              });
            } else {
              this.checkoutStore.setSelectedCouponId(null);
            }
          }
        }
      });
    });

    // Auto-calculate shipping fee whenever fulfillment is delivery,
    // warehouse is selected, shipping address is available, and items exist.
    effect(() => {
      const method = this.checkoutStore.fulfillmentMethod();
      const warehouse = this.checkoutStore.selectedWarehouse();
      const address = this.checkoutStore.shippingAddress();
      const items = this.items();

      if (method === DeliveryMethod.DELIVERY) {
        if (warehouse?.id && items.length > 0) {
          const cityCode = address?.cityMunicipalityCode || '';
          const variationIds = items.map(i => i.variationId).filter(Boolean);
          this.checkoutStore.calculateShippingFee({
            warehouseId: warehouse.id,
            cityCode,
            variationIds,
          });
        }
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

  onChangePromo() {
    this.showPromoDialog.set(true);
  }

  onSelectCoupon(id: number) {
    const info = this.couponValidationInfo()[id];
    if (info?.isApplicable) {
      this.userCouponPreference.set({ mode: 'manual', couponId: id });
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
    this.userCouponPreference.set({ mode: 'removed', couponId: null });
    this.checkoutStore.setSelectedCouponId(null);
    this.showPromoDialog.set(false);
  }

  isCouponApplicable(id: number): boolean {
    return this.couponValidationInfo()[id]?.isApplicable ?? false;
  }

  isDefaultAddress(address: Address): boolean {
    return this.defaultShippingAddressId() === address.id;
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

    const currentShippingAddr = this.checkoutStore.shippingAddress();
    const payload: CustomerOrderCreateRequest = {
      warehouseId: selectedWarehouse.id,
      shippingAddress: this.userAddress(),
      shippingAddressId: currentShippingAddr?.id || undefined,
      cityCode: currentShippingAddr?.cityMunicipalityCode || undefined,
      shippingMethod: this.checkoutStore.fulfillmentMethod(),
      items: this.items().map(i => ({
        variationId: i.variationId,
        quantity: i.qty,
      })),
      customerEmail: this.userEmail() || undefined,
      customerPhone: this.userPhone() || undefined,
      customerCouponId: this.checkoutStore.selectedCustomerCouponId() || undefined,
      isDirectCheckout: true,
      paymentMethodType: this.selectedPrimaryMethod(),
    };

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

    const isWallet = this.selectedPrimaryMethod() === 'PENTACORE_WALLET';
    const confirmHeader = isWallet ? 'Pay via Pentacore E-Wallet' : 'Confirm Purchase';
    const confirmMessage = isWallet
      ? `Pay ₱ ${this.total().toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} directly using your E-Wallet balance? ₱${this.total().toFixed(2)} will be deducted immediately.`
      : `Place this order for ₱ ${this.total().toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}? Payment instructions will be laid out on your order details page after confirmation.`;

    this.confirmationService.confirm({
      header: confirmHeader,
      message: confirmMessage,
      icon: isWallet ? 'pi pi-wallet' : 'pi pi-shopping-bag',
      acceptLabel: isWallet ? 'Pay Now' : 'Place Order',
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
        this.userCouponPreference.set({ mode: 'manual', couponId: prefs.couponId });
      }
      if (prefs.fulfillmentMethod) {
        this.checkoutStore.setFulfillmentMethod(prefs.fulfillmentMethod);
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

  private captureDirectCheckoutItem(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    const navigation = this.router.currentNavigation();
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
