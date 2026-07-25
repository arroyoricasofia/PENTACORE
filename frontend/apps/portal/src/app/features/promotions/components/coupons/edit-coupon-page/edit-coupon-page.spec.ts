import { EditCouponPage } from './edit-coupon-page';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { CouponApiService } from '../../../services/coupon-api';
import { ProductApiService } from '../../../../products/services/product-api';
import { CategoriesApiService } from '../../../../categories/services/categories-api';
import { of } from 'rxjs';
import { Title } from '@angular/platform-browser';
import { vi } from 'vitest';
import { ConfirmationService, MessageService } from 'primeng/api';
import {ComponentFixture, TestBed} from '@angular/core/testing';

describe('EditCouponPage', () => {
  let component: EditCouponPage;
  let fixture: ComponentFixture<EditCouponPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EditCouponPage],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        Title,
        {
          provide: CouponApiService,
          useValue: {
            get: vi.fn().mockReturnValue(
              of({
                id: '123',
                code: 'TEST20',
                couponType: 'PERCENTAGE',
                status: 'ACTIVE',
                percentageCoupon: { percentage: '0.20' },
              })
            ),
            updatePercentageCoupon: vi.fn().mockReturnValue(of({})),
            updateValueCoupon: vi.fn().mockReturnValue(of({})),
          },
        },
        {
          provide: ProductApiService,
          useValue: { getAll: vi.fn().mockReturnValue(of({ products: [], meta: {} })) },
        },
        { provide: CategoriesApiService, useValue: { getAll: vi.fn().mockReturnValue(of([])) } },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ 'coupon-id': '123' }),
              queryParamMap: convertToParamMap({}),
            },
          },
        },
        MessageService,
        ConfirmationService,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(EditCouponPage);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  }, 30000);
});
