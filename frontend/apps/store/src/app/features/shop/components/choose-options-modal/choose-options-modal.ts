import { Component, EventEmitter, Input, OnChanges, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { Product, Variation } from '@pentacore/models';
import { CartStore } from '../../../cart/store/cart.store';
import { Router } from '@angular/router';

@Component({
  selector: 'app-choose-options-modal',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    ButtonModule,
    InputNumberModule,
  ],
  templateUrl: './choose-options-modal.html',
  styleUrl: './choose-options-modal.scss',
})
export class ChooseOptionsModal implements OnChanges {
 @Input() visible = false;
  @Input() product: Product | null = null;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() addedToCart = new EventEmitter<void>();
 
  readonly cartStore = inject(CartStore);
  private router = inject(Router);
 
  selectedVariation: Variation | null = null;
  quantity = 1;
 
  /** Returns all unique attribute names across the product's variations */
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

  get subtotal(): number {
    return (this.selectedVariation?.price ?? this.product?.defaultVariation?.price ?? 0) * this.quantity;
  }
 
  ngOnChanges() {
    if (this.product) {
      // Defensive selection: Fallback to first variation if defaultVariation is missing
      this.selectedVariation = this.product.defaultVariation ?? this.product.variations?.[0] ?? null;
      this.quantity = 1;
    }
  }
 
  /** Returns unique values for a given attribute key across all variations */
  getAttributeValues(key: string): string[] {
    if (!this.product?.variations) return [];
    const values = this.product.variations
      .map(v => v.attributeValues?.find(av => av.attribute?.name.toLowerCase() === key.toLowerCase())?.value)
      .filter((v): v is string => !!v);
    return [...new Set(values)];
  }
 
  /** Selects the first variation matching the given attribute key+value */
  selectByAttribute(key: string, value: string) {
    if (!this.product?.variations) return;
    const match = this.product.variations.find(v => {
      const val = v.attributeValues?.find(av => av.attribute?.name.toLowerCase() === key.toLowerCase())?.value;
      return val === value;
    });
    if (match) this.selectedVariation = match;
  }

  /** Checks if the currently selected variation has the specified attribute value */
  isSelectedAttribute(key: string, value: string): boolean {
    if (!this.selectedVariation) return false;
    const val = this.selectedVariation.attributeValues?.find(av => av.attribute?.name.toLowerCase() === key.toLowerCase())?.value;
    return val === value;
  }
 
  isSelected(variation: Variation): boolean {
    return this.selectedVariation?.id === variation.id;
  }
 
  increment() {
    this.quantity++;
  }
 
  decrement() {
    if (this.quantity > 1) this.quantity--;
  }
 
  onAddToCart() {
    if (!this.product || !this.selectedVariation || !this.selectedVariation.id) return;
    this.cartStore.addItem({ variationId: this.selectedVariation.id, quantity: this.quantity });
    this.addedToCart.emit();
    this.close();
  }
 
  onProceedToCheckout() {
    if (!this.product || !this.selectedVariation || !this.selectedVariation.id) return;
    this.cartStore.addItem({ variationId: this.selectedVariation.id, quantity: this.quantity });
    this.router.navigate(['/checkout']);
  }
 
  close() {
    this.visible = false;
    this.visibleChange.emit(false);
  }
}


