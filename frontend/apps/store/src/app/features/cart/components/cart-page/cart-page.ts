import { Component, inject, OnInit } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';

export interface CartItem {
  id: number;
  name: string;
  price: number;
  quantity: number;
  imageUrl: string;
  selected: boolean;
  specs: { label: string; value: string }[];
}

@Component({
  selector: 'app-cart-page',
  standalone: true,
  imports: [CommonModule, FormsModule, ButtonModule, CheckboxModule],
  templateUrl: './cart-page.html',
  styleUrl: './cart-page.scss', // ✅ Removed duplicate styleUrl
})
export class CartPage implements OnInit {
  private titleService = inject(Title);
  selectAll = false;
  cartItems: CartItem[] = [];
  private location = inject(Location);

  ngOnInit(): void {
    this.titleService.setTitle('Cart');
    this.fetchCartData();
  }

  fetchCartData() {
    this.cartItems = [
      {
        id: 1,
        name: 'Oak Marine Laminated Plywood',
        price: 1968.0,
        quantity: 10,
        imageUrl:
          'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRJJ9yJLueZTuqHfZiDXFnE-kk_cmAAkI7_Gw&s',
        selected: false,
        specs: [
          { label: 'Size', value: "4' x 8'" },
          { label: 'Faces', value: 'Double Faced' },
          { label: 'Thickness', value: '8 mm' },
          { label: 'Edging', value: 'With Edging' },
          { label: 'Edging Length', value: '10 feet' },
        ],
      },
      {
        id: 2,
        name: 'Premium Teak Wood Panel',
        price: 2450.0,
        quantity: 5,
        imageUrl:
          'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRJJ9yJLueZTuqHfZiDXFnE-kk_cmAAkI7_Gw&s',
        selected: false,
        specs: [
          { label: 'Size', value: "2' x 6'" },
          { label: 'Faces', value: 'Single Faced' },
          { label: 'Thickness', value: '12 mm' },
          { label: 'Edging', value: 'No Edging' },
          { label: 'Edging Length', value: '0 feet' },
        ],
      },
      {
        id: 3,
        name: 'Industrial Birch Plywood',
        price: 1550.0,
        quantity: 2,
        imageUrl:
          'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRJJ9yJLueZTuqHfZiDXFnE-kk_cmAAkI7_Gw&s',
        selected: false,
        specs: [
          { label: 'Size', value: "4' x 4'" },
          { label: 'Faces', value: 'Raw' },
          { label: 'Thickness', value: '18 mm' },
          { label: 'Edging', value: 'With Edging' },
          { label: 'Edging Length', value: '8 feet' },
        ],
      },
    ];
  }

  get subtotal(): number {
    return this.cartItems
      .filter(item => item.selected)
      .reduce((acc, item) => acc + item.price * item.quantity, 0);
  }

  get selectedCount(): number {
    return this.cartItems.filter(item => item.selected).length;
  }

  updateQuantity(item: CartItem, change: number) {
    const newQty = item.quantity + change;
    if (newQty >= 1) item.quantity = newQty;
  }

  validateQuantity(item: CartItem) {
    if (item.quantity < 1 || !item.quantity) {
      item.quantity = 1;
    }
  }

  // ✅ Fix: Removed unused `event` parameter entirely — the method only needs `selectAll`
  toggleAll() {
    this.cartItems.forEach(item => (item.selected = this.selectAll));
  }

  deleteSelected() {
    this.cartItems = this.cartItems.filter(item => !item.selected);
  }

  navigateToPreviousPage() {
    this.location.back();
  }
}
