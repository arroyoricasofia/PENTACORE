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
import { getDefaultPrice, hasCustomerDiscount, getOriginalRetailPrice } from '../../../../shared/utils/get-default-price';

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
  readonly getDefaultPrice = getDefaultPrice;
  readonly hasCustomerDiscount = hasCustomerDiscount;
  readonly getOriginalRetailPrice = getOriginalRetailPrice;

  selectedVariation: Variation | null = null;
  quantity = 1;
  isSubmitting = false;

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
    const vImage = this.selectedVariation?.image?.url;
    const pImage = this.product?.thumbnail?.url;
    const rawImage = vImage || pImage;
    return rawImage ? getImageUrl(rawImage) : 'assets/placeholder.png';
  }

  get subtotal(): number {
    return (
      getDefaultPrice(this.selectedVariation ?? this.product?.defaultVariation) * this.quantity
    );
  }

  get isSlowMoving(): boolean {
    return this.product?.type === ProductType.SLOW;
  }

  get hasDiscount(): boolean {
    return hasCustomerDiscount(this.selectedVariation ?? this.product?.defaultVariation);
  }

  get originalRetailPriceValue(): number | null {
    return getOriginalRetailPrice(this.selectedVariation ?? this.product?.defaultVariation);
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['visible']?.currentValue === true) {
      this.isSubmitting = false;
    }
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
    if (this.isSubmitting) return;

    if (!this.product || !this.selectedVariation || !this.selectedVariation.id) {
      this.messageService.add({
        severity: 'error',
        summary: 'Selection Required',
        detail: 'Please select a valid product option before adding it to your cart.',
      });
      return;
    }

    this.isSubmitting = true;

    const specs =
      this.selectedVariation.attributeValues?.map(av => ({
        label: av.attribute?.name || 'Attribute',
        value: av.value,
      })) ?? [];

    this.cartStore.addItem({
      productId: this.product.id,
      categoryId: this.product.categoryId,
      variationId: this.selectedVariation.id,
      quantity: this.quantity,
      name: this.product.name,
      price: getDefaultPrice(this.selectedVariation),
      increment: this.productIncrement,
      imageUrl: getImageUrl(this.selectedVariation.image?.url || this.product.thumbnail?.url),
      specs,
      measurement: this.product.measurement,
    });
    this.addedToCart.emit();
    this.close();
  }

  onProceedToCheckout() {
    if (this.isSubmitting) return;

    if (!this.product || !this.selectedVariation || !this.selectedVariation.id) {
      this.messageService.add({
        severity: 'error',
        summary: 'Selection Required',
        detail: 'Please select a valid product option before proceeding.',
      });
      return;
    }

    if ((this.selectedVariation.maxStockQuantity ?? 0) <= 0) {
      this.messageService.add({
        severity: 'error',
        summary: 'Out of Stock',
        detail: 'This product variation is currently unavailable for purchase.',
      });
      return;
    }

    this.isSubmitting = true;

    const specs =
      this.selectedVariation.attributeValues?.map(av => ({
        label: av.attribute?.name || 'Attribute',
        value: av.value,
      })) ?? [];

    this.cartStore.buyNowItem({
      productId: this.product.id,
      categoryId: this.product.categoryId,
      variationId: this.selectedVariation.id,
      quantity: this.quantity,
      name: this.product.name,
      price: getDefaultPrice(this.selectedVariation),
      increment: this.productIncrement,
      imageUrl: getImageUrl(this.selectedVariation.image?.url || this.product.thumbnail?.url),
      specs,
      measurement: this.product.measurement,
    });

    this.close();
    void this.router.navigate(['/cart']);
  }

  close() {
    this.visible = false;
    this.visibleChange.emit(false);
    setTimeout(() => {
      this.isSubmitting = false;
    }, 300);
  }
}
