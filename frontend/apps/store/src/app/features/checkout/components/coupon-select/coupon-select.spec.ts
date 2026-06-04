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
});
