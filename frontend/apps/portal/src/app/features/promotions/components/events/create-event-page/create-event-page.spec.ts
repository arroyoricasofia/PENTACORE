import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, ActivatedRoute, convertToParamMap } from '@angular/router';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { CreateEventPage } from './create-event-page';
import { EventsApiService } from '../../../services/events-api';
import { CouponApiService } from '../../../services/coupon-api';
import { ProductApiService } from '../../../../products/services/product-api';
import { CategoriesApiService } from '../../../../categories/services/categories-api';
import { ConfirmationService, MessageService } from 'primeng/api';

describe('CreateEventPage', () => {
  let component: CreateEventPage;
  let fixture: ComponentFixture<CreateEventPage>;

  beforeEach(async () => {
    const mockEventsApi = {
      get: () => of({}),
      create: () => of({}),
      update: () => of({}),
    };

    await TestBed.configureTestingModule({
      imports: [CreateEventPage],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        Title,
        { provide: EventsApiService, useValue: mockEventsApi },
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
        MessageService,
        ConfirmationService,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(CreateEventPage);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  }, 30000);
});
