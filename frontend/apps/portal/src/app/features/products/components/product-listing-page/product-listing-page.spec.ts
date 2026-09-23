import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';

import { ProductListingPage } from './product-listing-page';
import { ProductDetailStore } from '../../store/product-detail.store';
import { ReturnPolicyApiService } from '../../../categories/services/return-policy-api';
import { ProductApiService } from '../../services/product-api';
import { VariationApiService } from '../../services/variation-api';
import { ProductImageApiService } from '../../services/product-image-api';
import { ConfirmationService, MessageService } from 'primeng/api';

describe('ProductListingPage', () => {
  let component: ProductListingPage;
  let fixture: ComponentFixture<ProductListingPage>;

  beforeEach(async () => {
    TestBed.resetTestingModule();

    const mockReturnPolicyApi = {
      getAll: () => of([]),
    };

    const mockProductApi = {
      get: () => of({}),
      update: () => of({}),
    };

    await TestBed.configureTestingModule({
      imports: [ProductListingPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        ProductDetailStore,
        { provide: ReturnPolicyApiService, useValue: mockReturnPolicyApi },
        { provide: ProductApiService, useValue: mockProductApi },
        { provide: VariationApiService, useValue: {} },
        { provide: ProductImageApiService, useValue: {} },
        ConfirmationService,
        MessageService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProductListingPage);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });
});
