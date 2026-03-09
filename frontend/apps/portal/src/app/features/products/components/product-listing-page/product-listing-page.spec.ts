import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';

import { ProductListingPage } from './product-listing-page';
import { ProductDetailStore } from '../../store/product-detail.store';

describe('ProductListingPage', () => {
  let component: ProductListingPage;
  let fixture: ComponentFixture<ProductListingPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductListingPage],
      providers: [provideRouter([]), provideHttpClient(), ProductDetailStore],
    }).compileComponents();

    fixture = TestBed.createComponent(ProductListingPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
