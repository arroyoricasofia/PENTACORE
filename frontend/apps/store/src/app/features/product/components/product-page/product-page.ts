import { Component, OnInit, inject } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';

import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectButtonModule } from 'primeng/selectbutton';
import { SelectModule } from 'primeng/select';
import { CheckboxModule } from 'primeng/checkbox';
import { TabsModule} from 'primeng/tabs';
import { SkeletonModule } from 'primeng/skeleton';

import { ProductStore } from '../../store/product.store';
import { FluidModule } from 'primeng/fluid';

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
    SkeletonModule
  ],
  templateUrl: './product-page.html',
  styleUrl: './product-page.scss',
})
export class ProductPage implements OnInit {
  protected readonly store = inject(ProductStore);
  private location = inject(Location);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  // Available Edgeband Lengths
  availableLengths = [
    { label: '10', value: 10 },
    { label: '20', value: 20 },
    { label: '30', value: 30 },
    { label: '40', value: 40 },
    { label: '50', value: 50 },
    { label: '100', value: 100 },
  ];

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

  addToWishlist() {
    alert('Success: Item added to your Wishlist!');
  }

  addToCart() {
    const product = this.store.product();
    if (!product) return;

    if (product.stock <= 0) {
      alert('Error: Item is out of stock!');
      return;
    }
    
    const quantity = this.store.quantity();
    if (quantity > product.stock) {
      alert(`Error: We only have ${product.stock} items available.`);
      return;
    }

    alert(
      `Success! Added ${quantity} item(s) to Cart.`
    );
    
    console.log('Cart Payload:', {
      productId: product.id,
      quantity: quantity,
      selectedAttributes: this.store.selectedAttributes(),
      edgebanding: this.store.selectedEdgebanding(),
    });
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
