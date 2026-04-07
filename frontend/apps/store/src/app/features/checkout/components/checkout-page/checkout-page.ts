import { Component, computed, effect, inject, linkedSignal, OnInit, signal, untracked } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { Title } from '@angular/platform-browser';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { DividerModule } from 'primeng/divider';
import { DialogModule } from 'primeng/dialog';
import { RadioButtonModule } from 'primeng/radiobutton';
import { ListboxModule } from 'primeng/listbox';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { TooltipModule } from 'primeng/tooltip';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { InputTextModule } from 'primeng/inputtext';

import { CartStore } from '../../../cart/store/cart.store';
import { CheckoutStore } from '../../store/checkout.store';
import { AuthService } from '../../../../core/services/auth-service';
import { Address, DeliveryMethod, PaymentMethod, Warehouse } from '@pentacore/models';
import { CustomerOrderCreateRequest } from '@pentacore/validators';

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
  variationId: number;
  name: string;
  image: string;
  price: number;
  qty: number;
  specs: ProductSpec[];
  warning?: string;
  stock?: number;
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
    AutoCompleteModule,
    InputTextModule
  ],
  templateUrl: './checkout-page.html',
  styleUrl: './checkout-page.scss',
})
export class CheckoutPage implements OnInit {
  private titleService = inject(Title);
  private location = inject(Location);
  
  protected cartStore = inject(CartStore);
  protected checkoutStore = inject(CheckoutStore);
  private authService = inject(AuthService);

  readonly DeliveryMethod = DeliveryMethod;
  readonly PaymentMethod = PaymentMethod;

  selectedWarehouseStatus = computed(() => {
    return this.checkoutStore.warehousesWithStockStatus().find(
      w => w.warehouse.id === this.checkoutStore.selectedWarehouse()?.id
    );
  });

  hasFulfillmentIssues = computed(() => {
    return this.selectedWarehouseStatus()?.isFullyStocked === false;
  });

  validationMessage = computed(() => {
    if (!this.userAddress()?.trim()) return 'Please enter a shipping address.';
    if (this.checkoutStore.fulfillmentMethod() === DeliveryMethod.PICKUP && !this.checkoutStore.selectedWarehouse()) {
        return 'Please select a warehouse for pickup.';
    }
    if (!this.checkoutStore.paymentMethod()) return 'Please select a payment method.';
    if (this.hasFulfillmentIssues()) return 'Please resolve stock issues to continue.';
    return null;
  });

  isCheckoutIncomplete = computed(() => !!this.validationMessage());

  showAddressDialog = signal(false);
  showFulfillmentDialog = signal(false);
  showPaymentDialog = signal(false);
  showPromoDialog = signal(false);

  filteredAddresses = signal<string[]>([]);

  userId = computed(() => this.authService.currentUser()?.id || '');
  userName = computed(() => {
    const user = this.authService.currentUser();
    return user ? (user.name || `${user.firstName} ${user.lastName}`) : '';
  });
  userEmail = linkedSignal(() => this.authService.currentUser()?.email || '');
  userPhone = linkedSignal(() => this.authService.currentUser()?.contactNo || '');
  userAddress = linkedSignal(() => {
    const addr = this.checkoutStore.shippingAddress();
    return addr ? `${addr.addressLine}, ${addr.barangay ? addr.barangay + ', ' : ''}${addr.cityMunicipality}, ${addr.province}, ${addr.country?.name || 'Philippines'}` : '';
  });

  userCompanyOverride = linkedSignal({
    source: () => this.authService.currentUser()?.id,
    computation: () => null
  });
  userCompany = computed(() => {
    const fromStore = this.checkoutStore.customerProfile()?.companyName || '';
    const override = this.userCompanyOverride();
    return override || fromStore;
  });

  items = signal<CartItem[]>([]);

  fulfillment: FulfillmentMethod = {
    id: 'delivery',
    method: 'Company Delivery',
    charge: 150.0,
  };

  payment: PaymentMethodProp = {
    id: 'PAY_CARD',
    method: 'Credit/Debit Card',
  };

  activePromo = {
    code: 'MARINE10',
    label: '10% OFF',
    discountValue: 0.1,
    validUntil: 'Dec 31, 2025',
  };

  constructor() {
    effect(() => {
      const cartItems = this.cartStore.items().filter(i => i.selected);
      const warehouse = this.checkoutStore.selectedWarehouse();
      
      const updatedItems = cartItems.map(i => {
        let warning = '';
        if (warehouse) {
            const variationStock = this.checkoutStore.variationStocks().find(v => v.id === i.variationId);
            const stock = variationStock?.stocks?.find(s => s.warehouseId === warehouse.id);
            const availableGood = (stock?.good || 0) - (stock?.reserved || 0);
            
            if (availableGood < i.quantity) {
                warning = `Only ${availableGood} available in ${warehouse.name}. Please reduce quantity or select a different warehouse.`;
            }
        }

        return {
          id: i.id,
          productId: i.productId,
          variationId: i.variationId,
          name: i.name,
          image: i.imageUrl || '',
          price: i.price,
          qty: i.quantity,
          specs: i.specs.map(s => ({ label: s.label, val: s.value })),
          warning: warning,
          stock: 0
        };
      });
      
      this.items.set(updatedItems);
    });

    effect(() => {
        this.fulfillment = {
            id: this.checkoutStore.fulfillmentMethod(),
            method: this.checkoutStore.fulfillmentMethod() === DeliveryMethod.PICKUP ? 'Store Pickup' : 'Company Delivery',
            charge: this.checkoutStore.fulfillmentMethod() === DeliveryMethod.DELIVERY ? 150 : 0
        };
    });

    effect(() => {
        const pm = this.checkoutStore.paymentMethod();
        if (pm) {
            this.payment = {
                id: pm as string,
                method: pm as string
            };
        } else {
            this.payment = {
                id: '',
                method: 'Select Payment Method'
            };
        }
    });

    effect(() => {
        const user = this.authService.currentUser();
        if (user) {
            untracked(() => {
                this.checkoutStore.loadAddresses(user.id);
                this.checkoutStore.loadCustomerProfile(user.id);
            });
        }
    });

    effect(() => {
        const addresses = this.checkoutStore.addresses();
        if (addresses.length > 0 && !this.checkoutStore.shippingAddress()) {
          this.checkoutStore.setShippingAddress(addresses[0]);
        }
    });

    effect(() => {
        const cartItems = this.cartStore.items().filter(i => i.selected).map(i => ({
            variationId: i.variationId,
            quantity: i.quantity
        }));
        this.checkoutStore.setCartItems(cartItems);
    });

    effect(() => {
        const selectedItems = this.cartStore.items().filter(i => i.selected);
        const itemIds = selectedItems.map(i => i.variationId);
        
        if (itemIds.length > 0) {
            this.checkoutStore.loadVariationStocks(itemIds);
            
            this.checkoutStore.loadPickupAvailability(
                selectedItems.map(i => ({ 
                    variationId: i.variationId, 
                    quantity: i.quantity 
                }))
            );
        }
    });
  }

  ngOnInit() {
    this.titleService.setTitle('Checkout');
  }

  navigateToPreviousPage() {
    this.location.back();
  }

  get subtotal(): number {
    return this.cartStore.subtotal();
  }

  get discountAmount(): number {
    return this.subtotal * (this.activePromo?.discountValue || 0);
  }

  get total(): number {
    return this.subtotal - this.discountAmount + this.fulfillment.charge;
  }

  updateQty(item: { id: number }, delta: number) {
    if (delta > 0) {
      this.cartStore.increment(item.id);
    } else if (delta < 0) {
      this.cartStore.decrement(item.id);
    }
  }

  onEditInfo() {
    this.showAddressDialog.set(true);
  }

  onChangeFulfillment() {
    this.showFulfillmentDialog.set(true);
  }

  onChangePayment() {
    this.showPaymentDialog.set(true);
  }

  onChangePromo() {
    alert('Promo code management will be implemented soon.');
  }

  filterAddresses(event: { query: string }) {
    const query = event.query.toLowerCase();
    const allAddresses = this.checkoutStore.addresses().map(addr => 
      `${addr.addressLine}, ${addr.barangay ? addr.barangay + ', ' : ''}${addr.cityMunicipality}, ${addr.province}, ${addr.country?.name || 'Philippines'}`
    );
    
    this.filteredAddresses.set(
      allAddresses.filter(a => a.toLowerCase().includes(query))
    );
  }

  selectAddress(address: Address) {
    this.checkoutStore.setShippingAddress(address);
    this.showAddressDialog.set(false);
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
        alert('Please select a fulfillment method and warehouse.');
        return;
    }

    if (!this.payment.id) {
        alert('Please select a payment method.');
        return;
    }

    const insufficientItems = this.items().filter(i => i.warning);
    if (insufficientItems.length > 0) {
        alert('Some items have insufficient stock in the selected warehouse. Please adjust your order or select a different warehouse.');
        return;
    }

    const payload: CustomerOrderCreateRequest = {
      warehouseId: selectedWarehouse.id,
      shippingAddress: this.userAddress(),
      shippingMethod: this.checkoutStore.fulfillmentMethod(),
      items: this.items().map((i) => ({ 
        variationId: i.variationId, 
        quantity: i.qty 
      })),
      customerEmail: this.userEmail(),
      customerPhone: this.userPhone(),
    };

    console.log('API Payload Generated:', JSON.stringify(payload, null, 2));

    this.checkoutStore.placeOrder(payload);
  }
}
