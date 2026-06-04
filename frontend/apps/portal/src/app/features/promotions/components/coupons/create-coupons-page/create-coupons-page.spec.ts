import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CreateCouponsPage } from './create-coupons-page';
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

describe('CreateCouponsPage', () => {
  let component: CreateCouponsPage;
  let fixture: ComponentFixture<CreateCouponsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreateCouponsPage],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        Title,
        {
          provide: CouponApiService,
          useValue: {
            create: vi.fn().mockReturnValue(of({})),
            get: vi.fn().mockReturnValue(of({})),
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
              paramMap: convertToParamMap({}),
              queryParamMap: convertToParamMap({}),
            },
          },
        },
        MessageService,
        ConfirmationService,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(CreateCouponsPage);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  }, 30000);
});
