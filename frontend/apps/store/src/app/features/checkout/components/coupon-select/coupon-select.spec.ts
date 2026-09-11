import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';

import { CouponSelect } from './coupon-select';

describe('CouponSelect', () => {
  let component: CouponSelect;
  let fixture: ComponentFixture<CouponSelect>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CouponSelect],
      providers: [
        MessageService,
        ConfirmationService,
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CouponSelect);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('couponValidationInfo', {});
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should emit couponSelected when an applicable coupon is selected', () => {
    let selectedId: number | null = null;
    component.couponSelected.subscribe(id => (selectedId = id));

    fixture.componentRef.setInput('couponValidationInfo', {
      101: { isApplicable: true, amountNeeded: 0, message: '', discountAmount: 50 },
    });

    component.onSelectCoupon(101);
    expect(selectedId).toBe(101);
  });

  it('should emit couponRemoved when remove coupon is clicked', () => {
    let removed = false;
    component.couponRemoved.subscribe(() => (removed = true));

    component.onRemoveCoupon();
    expect(removed).toBe(true);
  });
});
