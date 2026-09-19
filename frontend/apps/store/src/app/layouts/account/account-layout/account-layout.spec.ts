import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi, describe, it, beforeEach, expect } from 'vitest';
import { AccountLayout } from './account-layout';

import { provideHttpClient } from '@angular/common/http';
import { signal } from '@angular/core';
import { CouponsApiService } from '../../../features/coupons/services/coupons-api';

describe('AccountLayout', () => {
  let component: AccountLayout;
  let fixture: ComponentFixture<AccountLayout>;

  const mockCouponsApi = {
    availableCount: signal(0),
    refreshAvailableCount: vi.fn(),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AccountLayout],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: CouponsApiService, useValue: mockCouponsApi },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AccountLayout);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should compute flatNavItems by flattening all sections', () => {
    const flatItems = component.flatNavItems();
    expect(flatItems.length).toBe(6);
    expect(flatItems[0].label).toBe('My Profile');
    expect(flatItems[0].route).toBe('/account/user');
    expect(flatItems[2].label).toBe('Order History');
    expect(flatItems[2].route).toBe('/account/orders');
  });

  it('should scroll mobile account navigation left and right when accountNavTrack is present', () => {
    const scrollBySpy = vi.fn();
    component.accountNavTrack = {
      nativeElement: {
        scrollBy: scrollBySpy,
      } as unknown as HTMLElement,
    };

    component.scrollNav('left');
    expect(scrollBySpy).toHaveBeenCalledWith({ left: -180, behavior: 'smooth' });

    component.scrollNav('right');
    expect(scrollBySpy).toHaveBeenCalledWith({ left: 180, behavior: 'smooth' });
  });

  it('should safely handle scrollNav when accountNavTrack is undefined', () => {
    component.accountNavTrack = undefined;
    expect(() => component.scrollNav('left')).not.toThrow();
  });
});
