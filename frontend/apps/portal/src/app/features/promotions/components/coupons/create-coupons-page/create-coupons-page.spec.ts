import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CreateCouponsPage } from './create-coupons-page';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { CouponApiService } from '../../../services/coupon-api';
import { of } from 'rxjs';

describe('CreateCouponsPage', () => {
  let component: CreateCouponsPage;
  let fixture: ComponentFixture<CreateCouponsPage>;

  beforeEach(async () => {
    const mockCouponApi = {
      create: () => of({}),
    };

    await TestBed.configureTestingModule({
      imports: [CreateCouponsPage],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        { provide: CouponApiService, useValue: mockCouponApi },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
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
