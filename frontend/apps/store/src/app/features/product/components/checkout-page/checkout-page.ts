import { CommonModule, Location } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';

// ✅ Fix 1 & 2: Replace `any[]` with proper types in interfaces
export interface Spec {
  label: string;
  val: string;
}
export interface StockItem {
  name: string;
  qty: number;
}
export interface UserInfo {
  id: number;
  name: string;
  company: string;
  address: string;
  email: string;
  phone: string;
}
export interface CartItem {
  id: number;
  name: string;
  image: string;
  price: number;
  qty: number;
  specs: Spec[]; // ✅ was any[]
  warning?: string;
  stockNote?: string;
}
export interface FulfillmentMethod {
  id: string;
  method: string;
  charge: number;
}
export interface Warehouse {
  id: number;
  name: string;
  address: string;
  stock: StockItem[]; // ✅ was any[]
  status: string;
}
export interface Address {
  id: number;
  details: string;
}
export interface Promo {
  code: string;
  label: string;
  discountValue: number;
  validUntil: string;
  minSpend: number;
}

@Component({
  selector: 'app-checkout-page',
  imports: [CommonModule, ButtonModule, CardModule, FormsModule],
  templateUrl: './checkout-page.html',
  styleUrl: './checkout-page.scss',
})
export class CheckoutPage implements OnInit {
  private titleService = inject(Title);
  private location = inject(Location);

  // --- VISIBILITY STATES ---
  showEditInfoModal = false;
  showFulfillmentModal = false;
  showPaymentModal = false;
  showCardModal = false;
  showPromoModal = false;

  // --- SELECTION STATES ---
  fulfillmentType: 'pickup' | 'delivery' = 'delivery';
  selectedWarehouseId = 1; // ✅ removed `: number`
  selectedAddressId = 1; // ✅ removed `: number`
  searchTerm = ''; // ✅ removed `: string`

  // Payment States
  selectedPaymentMethod = 'card'; // ✅ removed `: string`
  hasCardInfo = false; // ✅ removed `: boolean`

  // Input Variables (Bound to Forms)
  inputCardNumber = ''; // ✅ removed `: string`
  inputCardHolder = ''; // ✅ removed `: string`
  inputExpiry = ''; // ✅ removed `: string`
  inputCVV = ''; // ✅ removed `: string`

  // Data Containers
  cardDetails = { number: '', holder: '' };

  // User Info Data
  userInfo: UserInfo = { id: 0, name: '', company: '', address: '', email: '', phone: '' };
  tempUserInfo: UserInfo = { id: 0, name: '', company: '', address: '', email: '', phone: '' };

  items: CartItem[] = [];
  fulfillment: FulfillmentMethod = { id: 'SHIP_STD', method: 'Company Delivery', charge: 150.0 };
  paymentDisplayMethod = 'Credit/Debit Card'; // ✅ removed `: string`

  activePromo: Promo = {
    code: 'MARINE10',
    label: '10% OFF',
    discountValue: 0.1,
    validUntil: 'Dec 31, 2025',
    minSpend: 4000,
  };
  availablePromos: Promo[] = [
    {
      code: 'MARINE10',
      label: '10% OFF',
      discountValue: 0.1,
      validUntil: 'Dec 31, 2025',
      minSpend: 4000,
    },
    {
      code: 'SUMMER5',
      label: '5% OFF',
      discountValue: 0.05,
      validUntil: 'Jun 30, 2026',
      minSpend: 2000,
    },
  ];
  warehouses: Warehouse[] = [
    {
      id: 1,
      name: 'Bulacan Warehouse',
      address: 'San Jose Del Monte, Bulacan',
      stock: [
        { name: 'Oak Plywood', qty: 200 },
        { name: 'Edging', qty: 580 },
      ],
      status: 'Ready',
    },
    {
      id: 3,
      name: 'Mandaluyong Warehouse',
      address: 'Mandaluyong City',
      stock: [
        { name: 'Oak Plywood', qty: 0 },
        { name: 'Edging', qty: 580 },
      ],
      status: 'Unavailable',
    },
  ];
  userAddresses: Address[] = [
    { id: 1, details: 'Mandaluyong City, Metro Manila' },
    { id: 2, details: 'San Jose Del Monte, Bulacan' },
  ];
  points = 150;
  promoSearch = '';

  ngOnInit() {
    this.titleService.setTitle('Checkout');
    this.loadMockData();
  }

  loadMockData() {
    this.userInfo = {
      id: 101,
      name: 'JUAN, DELA CRUZ',
      company: 'PENTACORE',
      address: 'Mandaluyong City, Metro Manila, Philippines',
      email: 'abc@gmail.com',
      phone: '0987654321',
    };
    this.items = [
      {
        id: 1,
        name: 'Oak Marine Laminated Plywood',
        image:
          'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR8IFR3-GpA_vQL2FDLONt8A0FPgib3LwssRg&s',
        price: 1968.0,
        qty: 10,
        specs: [
          { label: 'Size', val: "4' x 8'" },
          { label: 'Faces', val: 'Double Faced' },
          { label: 'Thickness', val: '8 mm' },
          { label: 'Edging', val: 'With Edging' },
          { label: 'Edging Length', val: '10 feet' },
        ],
        warning:
          'Only 5 available in Warehouse A. Please reduce quantity to 5 or select a different warehouse.',
      },
      {
        id: 2,
        name: 'White Marine Laminated Plywood Edging',
        image:
          'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTXe4S2RGcMsZmTuP8ScLOMbXjwcy4r5IIPNA&s',
        price: 68.0,
        qty: 10,
        specs: [{ label: 'Length', val: '50' }],
        stockNote: '50 in stock in Warehouse A',
      },
    ];
  }

  // --- GETTERS ---
  get subtotal() {
    return this.items.reduce((acc, i) => acc + i.price * i.qty, 0);
  }
  get total() {
    return this.subtotal + this.fulfillment.charge;
  }
  get filteredWarehouses() {
    const term = this.searchTerm.toLowerCase();
    return this.warehouses.filter(
      w => w.name.toLowerCase().includes(term) || w.address.toLowerCase().includes(term)
    );
  }
  get filteredPromos() {
    const term = this.promoSearch.toLowerCase();
    return this.availablePromos.filter(p => p.code.toLowerCase().includes(term));
  }

  // --- HANDLERS ---
  updateQty(item: CartItem, delta: number) {
    if (item.qty + delta >= 1) item.qty += delta;
  }
  validateQty(item: CartItem) {
    if (!item.qty || item.qty < 1) item.qty = 1;
  }

  onEditInfo() {
    this.tempUserInfo = { ...this.userInfo };
    this.showEditInfoModal = true;
  }
  saveUserInfo() {
    this.userInfo = { ...this.tempUserInfo };
    this.showEditInfoModal = false;
  }

  onChangeFulfillment() {
    this.fulfillmentType = this.fulfillment.id === 'PICKUP' ? 'pickup' : 'delivery';
    this.searchTerm = '';
    this.showFulfillmentModal = true;
  }
  closeFulfillment() {
    this.showFulfillmentModal = false;
  }
  selectWarehouse(id: number) {
    this.selectedWarehouseId = id;
  }
  selectAddress(id: number) {
    this.selectedAddressId = id;
  }
  applyFulfillment() {
    if (this.fulfillmentType === 'pickup') {
      const wh = this.warehouses.find(w => w.id === this.selectedWarehouseId);
      if (wh) this.fulfillment = { id: 'PICKUP', method: `Pickup: ${wh.name}`, charge: 0 };
    } else {
      const addr = this.userAddresses.find(a => a.id === this.selectedAddressId);
      if (addr) {
        this.fulfillment = { id: 'SHIP_STD', method: 'Company Delivery', charge: 150 };
        this.userInfo.address = addr.details;
      }
    }
    this.closeFulfillment();
  }

  onChangePayment() {
    this.showPaymentModal = true;
  }
  closePayment() {
    this.showPaymentModal = false;
  }
  openAddCardModal() {
    this.showPaymentModal = false;
    this.showCardModal = true;
  }
  openChangeCardModal() {
    this.showPaymentModal = false;
    this.showCardModal = true;
  }
  applyPaymentSelection() {
    if (this.selectedPaymentMethod === 'card' && !this.hasCardInfo) {
      this.openAddCardModal();
      return;
    }
    // ✅ Fix 3: typed as Record<string, string> instead of any
    const names: Record<string, string> = {
      ewallet: 'PentaCore E-wallet',
      card: 'Credit/Debit Card',
      bank: 'Bank Deposit',
      cod: 'Cash on Fulfillment',
    };
    this.paymentDisplayMethod = names[this.selectedPaymentMethod];
    this.closePayment();
  }
  closeCardModal() {
    this.showCardModal = false;
    this.showPaymentModal = true;
  }
  saveCardDetails() {
    if (!this.inputCardNumber || !this.inputCardHolder) {
      alert('Please fill in card details');
      return;
    }
    this.hasCardInfo = true;
    const lastFour = this.inputCardNumber.slice(-4);
    this.cardDetails.number = `***************${lastFour}`;
    this.cardDetails.holder = this.inputCardHolder.toUpperCase();
    this.paymentDisplayMethod = 'Credit/Debit Card';
    this.showCardModal = false;
    this.showPaymentModal = true;
  }

  onSeeAllPromos() {
    this.showPromoModal = true;
  }
  onChangePromo() {
    this.showPromoModal = true;
  }
  closePromo() {
    this.showPromoModal = false;
  }
  applyPromo(promo: Promo) {
    this.activePromo = promo;
    this.closePromo();
  }

  navigateToPreviousPage() {
    this.location.back();
  }
  onProceed() {
    alert('Proceeding to purchase...');
  }
  onRedeemPoints() {
    // TODO: implement points redemption logic  ✅ Fix 4: no longer an empty function
  }
}
