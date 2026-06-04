import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  inject,
  SimpleChanges,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { Product, ProductType, Variation } from '@pentacore/models';
import { CartStore } from '../../../cart/store/cart.store';
import { Router } from '@angular/router';
import { AuthService } from '../../../../core/services/auth-service';
import { ConfirmationService, MessageService } from 'primeng/api';
import { getImageUrl } from '../../../../core/services/get-image-url';
import { FormatMeasurementPipe } from '../../../../shared/pipes/format-measurement.pipe';

export interface DirectCheckoutItem {
  productId: number;
  variationId: number;
  name: string;
  image: string;
  price: number;
  qty: number;
  specs: { label: string; val: string }[];
}

export type ChooseOptionsMode = 'add-to-cart' | 'buy-now';

@Component({
  selector: 'app-choose-options-modal',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    ButtonModule,
    InputNumberModule,
    FormatMeasurementPipe,
  ],
  templateUrl: './choose-options-modal.html',
  styleUrl: './choose-options-modal.scss',
})
export class ChooseOptionsModal implements OnChanges {
  @Input() visible = false;
  @Input() product: Product | null = null;
  @Input() mode: ChooseOptionsMode = 'add-to-cart';
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() addedToCart = new EventEmitter<void>();
  @Output() proceedToCheckout = new EventEmitter<DirectCheckoutItem>();

  readonly cartStore = inject(CartStore);
  private router = inject(Router);
  protected authService = inject(AuthService);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);
  readonly ProductType = ProductType;

  selectedVariation: Variation | null = null;
  quantity = 1;

  get productIncrement(): number {
    return this.product?.increment ?? 1;
  }

  get attributeNames(): string[] {
    if (!this.product?.variations) return [];
    const names = new Set<string>();
    for (const v of this.product.variations) {
      for (const av of v.attributeValues ?? []) {
        const name = av.attribute?.name;
        if (name) {
          names.add(name);
        }
      }
    }
    return [...names];
  }

  get displayImage(): string {
    const vImage = this.selectedVariation?.image?.imageUrl;
    const pImage = this.product?.thumbnail?.imageUrl;
    const rawImage = vImage || pImage;
    return rawImage ? getImageUrl(rawImage) : 'assets/placeholder.png';
  }

  get subtotal(): number {
    return (
      (this.selectedVariation?.price ?? this.product?.defaultVariation?.price ?? 0) * this.quantity
    );
  }

  get isSlowMoving(): boolean {
    return this.product?.type === ProductType.SLOW;
  }

  ngOnChanges(changes: SimpleChanges) {
    if (
      (changes['product'] && this.product) ||
      (changes['visible']?.currentValue === true && this.product)
    ) {
      const defaultId = this.product.defaultVariation?.id;
      this.selectedVariation =
        this.product.variations?.find(v => v.id === defaultId) ??
        this.product.variations?.[0] ??
        null;
      this.quantity = this.product.increment ?? 1;
    }
  }

  getAttributeValues(key: string): string[] {
    if (!this.product?.variations) return [];
    const values = this.product.variations
      .map(
        v =>
          v.attributeValues?.find(av => av.attribute?.name.toLowerCase() === key.toLowerCase())
            ?.value
      )
      .filter((v): v is string => !!v);
    return [...new Set(values)];
  }

  selectByAttribute(key: string, value: string) {
    if (!this.product?.variations) return;
    const match = this.product.variations.find(v => {
      const val = v.attributeValues?.find(
        av => av.attribute?.name.toLowerCase() === key.toLowerCase()
      )?.value;
      return val === value;
    });
    if (match) this.selectedVariation = match;
  }

  isSelectedAttribute(key: string, value: string): boolean {
    if (!this.selectedVariation) return false;
    const val = this.selectedVariation.attributeValues?.find(
      av => av.attribute?.name.toLowerCase() === key.toLowerCase()
    )?.value;
    return val === value;
  }

  isSelected(variation: Variation): boolean {
    return this.selectedVariation?.id === variation.id;
  }

  onQuantityChange(qty: number) {
    const inc = this.productIncrement;
    this.quantity = Math.max(inc, Math.round(qty / inc) * inc);
  }

  onAddToCart() {
    if (!this.authService.isLoggedIn()) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Authentication Required',
        detail: 'You must be registered and logged in to add an item to the cart.',
        life: 4000,
      });
      void this.router.navigate(['/auth/login']);
      return;
    }
    if (!this.product || !this.selectedVariation || !this.selectedVariation.id) {
      this.messageService.add({
        severity: 'error',
        summary: 'Selection Required',
        detail: 'Please select a valid product option before adding it to your cart.',
      });
      return;
    }
    this.cartStore.addItem({ variationId: this.selectedVariation.id, quantity: this.quantity });
    this.addedToCart.emit();
    this.close();
  }

  onProceedToCheckout() {
    if (!this.authService.isLoggedIn()) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Authentication Required',
        detail: 'You must be registered and logged in to checkout an item.',
        life: 4000,
      });
      void this.router.navigate(['/auth/login']);
      return;
    }
    if (!this.product || !this.selectedVariation || !this.selectedVariation.id) {
      this.messageService.add({
        severity: 'error',
        summary: 'Selection Required',
        detail: 'Please select a valid product option before proceeding to checkout.',
      });
      return;
    }

    if ((this.selectedVariation.maxStockQuantity ?? 0) <= 0) {
      this.messageService.add({
        severity: 'error',
        summary: 'Out of Stock',
        detail: 'This product variation is currently unavailable for checkout.',
      });
      return;
    }

    const item: DirectCheckoutItem = {
      productId: this.product.id,
      variationId: this.selectedVariation.id,
      name: this.product.name,
      image: this.product.thumbnail?.imageUrl || '',
      price: this.selectedVariation.price ?? this.product.defaultVariation?.price ?? 0,
      qty: this.quantity,
      specs:
        this.selectedVariation.attributeValues?.map(av => ({
          label: av.attribute?.name || 'Attribute',
          val: av.value,
        })) ?? [],
    };

    this.confirmationService.confirm({
      header: 'Proceed to Checkout',
      message: `Continue to checkout with ${this.quantity} ${this.quantity === 1 ? 'item' : 'items'} of ${this.product.name}?`,
      icon: 'pi pi-shopping-bag',
      acceptLabel: 'Proceed',
      rejectLabel: 'Cancel',
      rejectButtonProps: { label: 'Cancel', severity: 'secondary', text: true },
      accept: () => {
        this.proceedToCheckout.emit(item);
      },
    });
  }

  close() {
    this.visible = false;
    this.visibleChange.emit(false);
  }
}
