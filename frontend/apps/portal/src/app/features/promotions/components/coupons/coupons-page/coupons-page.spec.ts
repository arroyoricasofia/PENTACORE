import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CouponsPage } from './coupons-page';

import { Title } from '@angular/platform-browser';
import { of } from 'rxjs';
import { CouponApiService } from '../../../services/coupon-api';
import { ChangeDetectorRef } from '@angular/core';
import { ConfirmationService } from 'primeng/api';

describe('CouponsPage', () => {
  let component: CouponsPage;
  let fixture: ComponentFixture<CouponsPage>;

  const couponApiMock = {
    getAll: () => of({ coupons: [], meta: { total: 0 } }),
    getActiveCoupons: () => of([]),
    getAvailableCoupons: () => of([]),
    claimCoupon: () => of({}),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CouponsPage],
      providers: [
        { provide: CouponApiService, useValue: couponApiMock },
        Title,
        ChangeDetectorRef,
        ConfirmationService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CouponsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
