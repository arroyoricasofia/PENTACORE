import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Product, Variation } from '@pentacore/models';
import { vi } from 'vitest';

import { ChooseOptionsModal } from './choose-options-modal';

describe('ChooseOptionsModal', () => {
  let component: ChooseOptionsModal;
  let fixture: ComponentFixture<ChooseOptionsModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChooseOptionsModal],
      providers: [provideNoopAnimations(), MessageService, ConfirmationService],
    }).compileComponents();

    fixture = TestBed.createComponent(ChooseOptionsModal);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should prevent double submission on onAddToCart', () => {
    const mockVariation = {
      id: 101,
      maxStockQuantity: 10,
      attributeValues: [],
    } as unknown as Variation;

    const mockProduct = {
      id: 1,
      name: 'Plywood',
      categoryId: 10,
      increment: 1,
      defaultVariation: mockVariation,
      variations: [mockVariation],
    } as unknown as Product;

    component.product = mockProduct;
    component.selectedVariation = mockVariation;
    component.quantity = 1;
    component.isSubmitting = false;

    const addItemSpy = vi.spyOn(component.cartStore, 'addItem');

    // First click
    component.onAddToCart();
    expect(addItemSpy).toHaveBeenCalledTimes(1);
    expect(component.isSubmitting).toBe(true);

    // Rapid second click while closing
    component.onAddToCart();
    expect(addItemSpy).toHaveBeenCalledTimes(1);
  });

  it('should prevent double submission on onProceedToCheckout', () => {
    const mockVariation = {
      id: 101,
      maxStockQuantity: 10,
      attributeValues: [],
    } as unknown as Variation;

    const mockProduct = {
      id: 1,
      name: 'Plywood',
      categoryId: 10,
      increment: 1,
      defaultVariation: mockVariation,
      variations: [mockVariation],
    } as unknown as Product;

    component.product = mockProduct;
    component.selectedVariation = mockVariation;
    component.quantity = 1;
    component.isSubmitting = false;

    const buyNowSpy = vi.spyOn(component.cartStore, 'buyNowItem');

    // First click
    component.onProceedToCheckout();
    expect(buyNowSpy).toHaveBeenCalledTimes(1);
    expect(component.isSubmitting).toBe(true);

    // Rapid second click while closing
    component.onProceedToCheckout();
    expect(buyNowSpy).toHaveBeenCalledTimes(1);
  });

  it('should reset isSubmitting when visible becomes true', () => {
    component.isSubmitting = true;
    component.ngOnChanges({
      visible: {
        currentValue: true,
        previousValue: false,
        firstChange: false,
        isFirstChange: () => false,
      },
    });
    expect(component.isSubmitting).toBe(false);
  });
});
