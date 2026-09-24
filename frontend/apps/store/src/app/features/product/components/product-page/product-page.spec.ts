import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';

import type { ProductDetailResponse } from '../../services/products-api';
import { ProductPage } from './product-page';

describe('ProductPage', () => {
  let component: ProductPage;
  let fixture: ComponentFixture<ProductPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        MessageService,
        ConfirmationService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProductPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render return policy when product has one', () => {
    const mockProduct: ProductDetailResponse = {
      id: 1,
      name: 'Test Product',
      slug: 'test-product',
      sku: 'TP-1',
      stock: 10,
      price: 100,
      description: 'Test description',
      increment: 1,
      images: [],
      attributes: [],
      edgebanding: [],
      viewerCount: 1,
      returnPolicy: {
        id: 1,
        name: 'Standard Return Policy',
        content: '<p>Items must be returned within 7 days in original condition.</p>',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
    };

    component['store'].setProduct(mockProduct);
    component['store'].setActiveTab('returnPolicies');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Standard Return Policy');
    expect(compiled.textContent).toContain('Items must be returned within 7 days in original condition.');
  });
});

