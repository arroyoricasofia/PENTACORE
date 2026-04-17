import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CreateCouponsPage } from './create-coupons-page';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { CouponApiService } from '../../../services/coupon-api';
import { ProductApiService } from '../../../../products/services/product-api';
import { CategoriesApiService } from '../../../../categories/services/categories-api';
import { of } from 'rxjs';

describe('CreateCouponsPage', () => {
  let component: CreateCouponsPage;
  let fixture: ComponentFixture<CreateCouponsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreateCouponsPage],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        { provide: CouponApiService, useValue: { create: () => of({}), get: () => of({}) } },
        { provide: ProductApiService, useValue: { getAll: () => of({ products: [], meta: {} }) } },
        { provide: CategoriesApiService, useValue: { getAll: () => of([]) } },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({}),
              queryParamMap: convertToParamMap({}),
            },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CreateCouponsPage);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });
});
