import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ConfirmationService, MessageService } from 'primeng/api';

import { ProductImagesPage } from './product-images-page';
import { ProductDetailStore } from '../../store/product-detail.store';
import { ProductApiService } from '../../services/product-api';
import { VariationApiService } from '../../services/variation-api';
import { ProductImageApiService } from '../../services/product-image-api';

describe('ProductImagesPage', () => {
  let component: ProductImagesPage;
  let fixture: ComponentFixture<ProductImagesPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductImagesPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        ProductDetailStore,
        { provide: ProductApiService, useValue: {} },
        { provide: VariationApiService, useValue: {} },
        { provide: ProductImageApiService, useValue: {} },
        ConfirmationService,
        MessageService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProductImagesPage);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });
});
