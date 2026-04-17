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
import { AuthService } from '../../../../core/services/auth-service';
import { MessageService } from 'primeng/api';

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
  private authService = inject(AuthService);
  private messageService = inject(MessageService);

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
    if (!this.authService.isLoggedIn()) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Authentication Required',
        detail: 'You must be registered and logged in to add an item to the cart.',
        life: 4000
      });
      this.router.navigate(['/auth/login']);
      return;
    }

    const variation = this.store.currentVariation();
    if (!variation) {
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: 'Please select all required options.',
        life: 4000
      });
      return;
    }

    const quantity = this.store.quantity();

    this.cartStore.addItem({ variationId: variation.id, quantity });
    this.messageService.add({
      severity: 'success',
      summary: 'Success',
      detail: `Added ${quantity} item(s) to Cart.`,
      life: 4000
    });
  }

  buyNow() {
    if (!this.authService.isLoggedIn()) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Authentication Required',
        detail: 'You must be registered and logged in to checkout an item.',
        life: 4000
      });
      this.router.navigate(['/auth/login']);
      return;
    }

    const product = this.store.product();
    const variation = this.store.currentVariation();
    if (!product || !variation) {
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: 'Please select all required options.',
        life: 4000
      });
      return;
    }

    if (product.stock <= 0) {
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: 'Item is out of stock!',
        life: 4000
      });
      return;
    }

    void this.router.navigate(['/checkout'], {
      state: {
        directCheckoutItem: {
          productId: product.id,
          variationId: variation.id,
          name: product.name,
          image: product.images?.[0] || '',
          price: variation.price ?? 0,
          qty: this.store.quantity(),
          specs: variation.attributeValues?.map((av) => ({
            label: av.attribute?.name || 'Attribute',
            val: av.value,
          })) ?? [],
        },
      },
    });
  }

  navigateToPreviousPage() {
    this.location.back();
  }
}
