import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';

// --- 1. DATA CONTRACTS (API Interfaces) ---
export interface UserInfo {
  id: number;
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

export interface PaymentMethod {
  id: string;
  method: string;
}

export interface Promo {
  code: string;
  label: string;
  discountValue: number;
  validUntil: string;
}

export interface CreateOrderPayload {
  userId: number;
  items: { productId: number; qty: number }[];
  fulfillmentId: string;
  paymentId: string;
  promoCode?: string;
  totals: {
    subtotal: number;
    delivery: number;
    discount: number;
    grandTotal: number;
  };
}

@Component({
  selector: 'app-checkout-page',
  standalone: true,
  imports: [CommonModule, ButtonModule, CardModule],
  templateUrl: './checkout-page.html',
  styleUrl: './checkout-page.scss',
})
export class CheckoutPage implements OnInit {
  private titleService = inject(Title);
  // --- UI STATE ---
  isLoading = false;
  isSubmitting = false;

  // --- DATA MODELS (Initialized with defaults) ---
  userInfo: UserInfo = {
    id: 0,
    name: '',
    company: '',
    address: '',
    email: '',
    phone: '',
  };

  items: CartItem[] = [];

  fulfillment: FulfillmentMethod = {
    id: 'SHIP_STD',
    method: 'Company Delivery',
    charge: 150.0,
  };

  payment: PaymentMethod = {
    id: 'PAY_CARD',
    method: 'Credit/Debit Card',
  };

  activePromo: Promo = {
    code: 'MARINE10',
    label: '10% OFF',
    discountValue: 0.1,
    validUntil: 'Dec 31, 2025',
  };

  points = 150;

  private http = inject(HttpClient);

  ngOnInit() {
    this.titleService.setTitle('Checkout');
    this.loadMockData();
  }

  // --- 2. MOCK DATA LOADER ---
  loadMockData() {
    this.isLoading = true;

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
        productId: 501,
        name: 'Oak Marine Laminated Plywood',
        image:
          'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTW7bE-lFYHGs0QFS3DneC3S7IvxysrGd1jzQ&s',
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
        stock: 5,
      },
      {
        id: 2,
        productId: 502,
        name: 'White Marine Laminated Plywood Edging',
        image:
          'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRrUoyCNVXD9sEIn6SqxxVLP3bmb7Yu7iPMdQ&s',
        price: 68.0,
        qty: 10,
        specs: [{ label: 'Length', val: '50' }],
        stock: 50,
      },
    ];

    this.isLoading = false;
  }

  // --- 3. DYNAMIC CALCULATIONS ---
  get subtotal(): number {
    return this.items.reduce((acc, item) => acc + item.price * item.qty, 0);
  }

  get discountAmount(): number {
    return this.subtotal * this.activePromo.discountValue;
  }

  get total(): number {
    return this.subtotal - this.discountAmount + this.fulfillment.charge;
  }

  // --- 4. FUNCTIONAL HANDLERS ---

  updateQty(item: CartItem, delta: number) {
    const newQty = item.qty + delta;
    if (newQty >= 1) {
      item.qty = newQty;
    }
  }

  // --- BUTTON ALERT HANDLERS ---
  onEditInfo() {
    alert('Edit Info button is working!');
    console.log('OPEN: Edit Info Dialog');
  }

  onChangeFulfillment() {
    alert('Change Fulfillment button is working!');
    console.log('OPEN: Fulfillment Dialog');
  }

  onChangePayment() {
    alert('Change Payment button is working!');
    console.log('OPEN: Payment Dialog');
  }

  onSeeAllPromos() {
    alert('See All Promos button is working!');
    console.log('OPEN: Promos Dialog');
  }

  onChangePromo() {
    alert('Change Promo button is working!');
    console.log('OPEN: Change Promo Dialog');
  }

  onRedeemPoints() {
    // Keeping the logic here as it's a specific action
    if (this.points > 0) {
      if (confirm(`Redeem ${this.points} points?`)) {
        this.points = 0; // Optimistic update
        alert('Points redeemed successfully!');
      }
    } else {
      alert('You have 0 points to redeem.');
    }
  }

  // --- 5. MAIN ACTION: SUBMIT ---
  onProceed() {
    this.isSubmitting = true;

    // Construct Payload
    const payload: CreateOrderPayload = {
      userId: this.userInfo.id,
      items: this.items.map((i) => ({ productId: i.productId, qty: i.qty })),
      fulfillmentId: this.fulfillment.id,
      paymentId: this.payment.id,
      promoCode: this.activePromo.code,
      totals: {
        subtotal: this.subtotal,
        delivery: this.fulfillment.charge,
        discount: this.discountAmount,
        grandTotal: this.total,
      },
    };

    console.log('API Payload Generated:', JSON.stringify(payload, null, 2));

    setTimeout(() => {
      this.isSubmitting = false;
      alert(
        `Proceed with Purchase button is working! Total Order: ₱${this.total.toLocaleString()}`,
      );
    }, 500);
  }
}
