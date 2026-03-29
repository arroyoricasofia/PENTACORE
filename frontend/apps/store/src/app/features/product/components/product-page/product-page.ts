import { Component, OnInit, inject } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';

import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectButtonModule } from 'primeng/selectbutton';
import { SelectModule } from 'primeng/select';
import { CheckboxModule } from 'primeng/checkbox';
import { TabsModule } from 'primeng/tabs';
import { SkeletonModule } from 'primeng/skeleton';

import { ProductStore } from '../../store/product.store';
import { FluidModule } from 'primeng/fluid';
import { CartStore } from '../../../cart/store/cart.store';

@Component({
  selector: 'app-product-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    InputNumberModule,
    SelectButtonModule,
    SelectModule,
    CheckboxModule,
    TabsModule,
    FluidModule,
    SkeletonModule,
  ],
  templateUrl: './product-page.html',
  styleUrl: './product-page.scss',
})
export class ProductPage implements OnInit {
  protected readonly store = inject(ProductStore);
  private location = inject(Location);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private cartStore = inject(CartStore);

  // View State managed by Store
  selectedImage = '';

  ngOnInit() {
    const id = this.route.snapshot.paramMap.get('slug-and-id');
    console.log('[ProductPage] Slug and ID from route:', id);
    if (id) {
      this.store.loadProduct(id);
    } else {
      console.warn('[ProductPage] No slug-and-id found in route params');
    }
  }

  setMainImage(img: string) {
    console.log('[ProductPage] Setting main image:', img);
    this.selectedImage = img;
  }

  selectAttribute(name: string, value: string) {
    this.store.setAttribute(name, value);
  }

  addToCart() {
    const variation = this.store.currentVariation();
    if (!variation) {
      alert('Error: Please select all required options.');
      return;
    }

    const quantity = this.store.quantity();

    this.cartStore.addItem({ variationId: variation.id, quantity });
    alert(`Success! Added ${quantity} item(s) to Cart.`);
  }

  buyNow() {
    const product = this.store.product();
    if (!product) return;

    if (product.stock <= 0) {
      alert('Error: Item is out of stock!');
      return;
    }

    this.router.navigate(['checkout']);
  }

  navigateToPreviousPage() {
    this.location.back();
  }
}
