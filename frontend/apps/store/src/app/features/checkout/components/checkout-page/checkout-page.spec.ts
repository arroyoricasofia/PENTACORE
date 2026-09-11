import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { CheckoutPage } from './checkout-page';
import { CheckoutStore } from '../../store/checkout.store';
import { OrdersApiService } from '../../../orders/services/orders-api.service';
import { CustomerCouponWithDetails } from '@pentacore/models';
import { vi } from 'vitest';

describe('CheckoutPage', () => {
  let component: CheckoutPage;
  let fixture: ComponentFixture<CheckoutPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CheckoutPage],
      providers: [
        MessageService,
        ConfirmationService,
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: OrdersApiService,
          useValue: {
            getOrderById: vi.fn().mockReturnValue(of({})),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CheckoutPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('Coupon auto-application', () => {
    let store: InstanceType<typeof CheckoutStore>;

    beforeEach(() => {
      store = TestBed.inject(CheckoutStore);
      component.items.set([
        {
          id: 1,
          productId: 10,
          categoryId: 5,
          variationId: 100,
          name: 'Test Item',
          image: '',
          price: 500,
          qty: 2, // subtotal = 1000
          specs: [],
        },
      ]);
    });

    it('should compute bestApplicableCoupon based on highest discount amount', () => {
      const coupons: CustomerCouponWithDetails[] = [
        {
          id: 'c1',
          customerCouponId: 1,
          code: '10PERCENT',
          couponType: 'PERCENTAGE',
          discount: '10%',
          rawDiscountValue: '10',
          minimumPurchaseAmount: '200',
          validityEnd: '2026-12-31',
          isPercentage: true,
          maximumDiscount: null,
        },
        {
          id: 'c2',
          customerCouponId: 2,
          code: 'FLAT200',
          couponType: 'VALUE',
          discount: '₱200',
          rawDiscountValue: '200',
          minimumPurchaseAmount: '500',
          validityEnd: '2026-12-31',
          isPercentage: false,
          maximumDiscount: null,
        },
      ];

      store.setActiveCoupons(coupons);

      // 10% of 1000 = 100. FLAT200 of 1000 = 200. Best should be c2 (FLAT200, id=2).
      const best = component.bestApplicableCoupon();
      expect(best?.customerCouponId).toBe(2);
    });

    it('should tie-break equal discounts with earliest validityEnd', () => {
      const coupons: CustomerCouponWithDetails[] = [
        {
          id: 'c1',
          customerCouponId: 1,
          code: 'SAVE100_LATER',
          couponType: 'VALUE',
          discount: '₱100',
          rawDiscountValue: '100',
          minimumPurchaseAmount: '200',
          validityEnd: '2026-12-31',
          isPercentage: false,
          maximumDiscount: null,
        },
        {
          id: 'c2',
          customerCouponId: 2,
          code: 'SAVE100_SOON',
          couponType: 'VALUE',
          discount: '₱100',
          rawDiscountValue: '100',
          minimumPurchaseAmount: '200',
          validityEnd: '2026-10-01',
          isPercentage: false,
          maximumDiscount: null,
        },
      ];

      store.setActiveCoupons(coupons);

      const best = component.bestApplicableCoupon();
      expect(best?.customerCouponId).toBe(2);
    });

    it('should not select a coupon if none meet minimum purchase', () => {
      const coupons: CustomerCouponWithDetails[] = [
        {
          id: 'c1',
          customerCouponId: 1,
          code: 'HIGHMIN',
          couponType: 'VALUE',
          discount: '₱500',
          rawDiscountValue: '500',
          minimumPurchaseAmount: '5000', // requires 5000, subtotal is 1000
          validityEnd: '2026-12-31',
          isPercentage: false,
          maximumDiscount: null,
        },
      ];

      store.setActiveCoupons(coupons);

      expect(component.bestApplicableCoupon()).toBeNull();
    });

    it('should track manual coupon selection and removal', () => {
      expect(component.userCouponPreference().mode).toBe('auto');

      const coupons: CustomerCouponWithDetails[] = [
        {
          id: 'c5',
          customerCouponId: 5,
          code: 'SAVE50',
          couponType: 'VALUE',
          discount: '₱50',
          rawDiscountValue: '50',
          minimumPurchaseAmount: '100',
          validityEnd: '2026-12-31',
          isPercentage: false,
          maximumDiscount: null,
        },
      ];
      store.setActiveCoupons(coupons);

      component.onSelectCoupon(5);
      expect(component.userCouponPreference().mode).toBe('manual');
      expect(component.userCouponPreference().couponId).toBe(5);

      component.onRemoveCoupon();
      expect(component.userCouponPreference().mode).toBe('removed');
      expect(store.selectedCustomerCouponId()).toBeNull();
    });
  });
});
