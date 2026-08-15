import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi, describe, it, expect, beforeEach } from 'vitest';

import { CouponsPage } from './coupons-page';

import { Title } from '@angular/platform-browser';
import { of } from 'rxjs';
import { CouponApiService } from '../../../services/coupon-api';
import { ChangeDetectorRef } from '@angular/core';
import { ConfirmationService } from 'primeng/api';

describe('CouponsPage', () => {
  let component: CouponsPage;
  let fixture: ComponentFixture<CouponsPage>;

  interface GetAllParams {
    query?: string;
    [key: string]: unknown;
  }

  const couponApiMock = {
    getAll: vi.fn((_params?: GetAllParams) => of({ coupons: [], meta: { total: 0 } })),
    getActiveCoupons: vi.fn(() => of([])),
    getAvailableCoupons: vi.fn(() => of([])),
    claimCoupon: vi.fn(() => of({})),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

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

  it('should trigger live filtering on search input', async () => {
    vi.useFakeTimers();

    component.searchValue = 'SUMMER';
    component.onSearchInput();
    expect(couponApiMock.getAll).toHaveBeenCalledTimes(1); // initial load call on init

    vi.advanceTimersByTime(300);
    await Promise.resolve(); // flush microtasks so the debounced call's subscribe resolves

    expect(couponApiMock.getAll).toHaveBeenCalledTimes(2);
    const lastCallArgs = couponApiMock.getAll.mock.calls.at(-1)?.[0];
    expect(lastCallArgs).toBeDefined();
    expect(lastCallArgs!.query).toBe('SUMMER');

    vi.useRealTimers();
  });

  it('should load coupons immediately on search clear', () => {
    component.searchValue = 'SUMMER';
    component.onSearchClear();
    expect(component.searchValue).toBe('');

    const lastCallArgs = couponApiMock.getAll.mock.calls.at(-1)?.[0];
    expect(lastCallArgs).toBeDefined();
    expect(lastCallArgs!.query).toBeUndefined();
  });
});