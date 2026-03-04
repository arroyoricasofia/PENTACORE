import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';

import { CreateProductDetails } from './create-product-details';

describe('CreateProductDetails', () => {
  let component: CreateProductDetails;
  let fixture: ComponentFixture<CreateProductDetails>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreateProductDetails, RouterTestingModule],
    }).compileComponents();

    fixture = TestBed.createComponent(CreateProductDetails);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
