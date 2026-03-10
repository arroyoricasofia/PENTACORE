import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';

import { ProductInfoContainer } from './product-info-container';

describe('ProductInfoContainer', () => {
  let component: ProductInfoContainer;
  let fixture: ComponentFixture<ProductInfoContainer>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductInfoContainer],
      providers: [provideRouter([]), provideHttpClient()],
    }).compileComponents();

    fixture = TestBed.createComponent(ProductInfoContainer);
    fixture.componentRef.setInput('id', '1');
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
