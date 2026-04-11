import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { FormsModule } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { CartStore } from '@cart-store';
import { AuthService } from '../../../../core/services/auth-service';

export interface WishlistVariant {
  id: string;
  size: string;
  thickness: string;
  edgingLength: string;
  faces: string;
  edging: string;
  status: string;
  price: number;
  selected: boolean;
}

export interface WishlistProduct {
  id: string;
  name: string;
  image: string;
  fromPrice: number;
  variants: WishlistVariant[];
  variantsExpanded: boolean;
  selected: boolean;
}

@Component({
  selector: 'app-wishlist-page',
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    CheckboxModule,
    ConfirmDialogModule,
    ToastModule,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './wishlist-page.html',
  styleUrl: './wishlist-page.scss',
})
export class WishlistPage implements OnInit {
  private titleService = inject(Title);
  products: WishlistProduct[] = [
    {
      id: 'p1',
      name: 'Oak Marine Laminated Plywood',
      image: 'assets/images/plywood.jpg',
      fromPrice: 1968,
      variantsExpanded: true,
      selected: false,
      variants: [
        {
          id: 'v1',
          size: "4' x 8'",
          thickness: '12 mm',
          edgingLength: '10 feet',
          faces: 'Double Faced',
          edging: 'With Edging',
          status: '',
          price: 1968,
          selected: false,
        },
        {
          id: 'v2',
          size: "4' x 8'",
          thickness: '8 mm',
          edgingLength: '10 feet',
          faces: 'Double Faced',
          edging: 'With Edging',
          status: '',
          price: 1968,
          selected: false,
        },
      ],
    },
  ];

  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private cartStore = inject(CartStore);
  private authService = inject(AuthService);

  // ─── Select All ───────────────────────────────────────────────────────────
  get allSelected(): boolean {
    return this.allVariants.length > 0 && this.allVariants.every(v => v.selected);
  }

  get allVariants(): WishlistVariant[] {
    return this.products.flatMap(p => p.variants);
  }

  onSelectAll(checked: boolean): void {
    this.products.forEach(p => {
      p.selected = checked;
      p.variants.forEach(v => (v.selected = checked));
    });
  }

  onProductSelect(product: WishlistProduct, checked: boolean): void {
    product.selected = checked;
    product.variants.forEach(v => (v.selected = checked));
  }

  onVariantSelect(product: WishlistProduct): void {
    product.selected = product.variants.every(v => v.selected);
  }

  // ─── Delete Selected ──────────────────────────────────────────────────────
  get hasSelected(): boolean {
    return this.allVariants.some(v => v.selected);
  }

  onDelete(): void {
    if (!this.hasSelected) return;
    this.confirmationService.confirm({
      message: 'Remove selected items from your wishlist?',
      header: 'Remove Items',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, Remove',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => {
        this.products = this.products
          .map(p => ({ ...p, variants: p.variants.filter(v => !v.selected) }))
          .filter(p => p.variants.length > 0);
        this.messageService.add({
          severity: 'info',
          summary: 'Removed',
          detail: 'Selected items removed from wishlist.',
          life: 4000,
        });
      },
    });
  }

  // ─── Toggle Variants ──────────────────────────────────────────────────────
  toggleVariants(product: WishlistProduct): void {
    product.variantsExpanded = !product.variantsExpanded;
  }

  // ─── Actions ──────────────────────────────────────────────────────────────
  onViewDetails(product: WishlistProduct): void {
    // Format: slug-and-id e.g. "oak-marine-laminated-plywood-p1"
    const slug = product.name.toLowerCase().replace(/\s+/g, '-');
    this.router.navigate(['/product', `${slug}-${product.id}`]);
  }

  onAddToCart(variant: WishlistVariant): void {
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

    const variationId = parseInt(variant.id.replace(/\D/g, ''));
    if (isNaN(variationId)) {
      console.warn('Invalid variation ID:', variant.id);
      return;
    }

    this.cartStore.addItem({ variationId, quantity: 1 });
    this.messageService.add({
      severity: 'success',
      summary: 'Added to Cart',
      detail: `Variant (${variant.thickness}, ${variant.size}) added to cart.`,
      life: 4000,
    });
  }

  goBack(): void {
    this.router.navigate(['']);
  }

  ngOnInit() {
    this.titleService.setTitle('Wishlist');
  }
}
