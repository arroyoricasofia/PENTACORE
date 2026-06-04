import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';

import { CreateProduct } from './create-product';

import { Title } from '@angular/platform-browser';
import { of } from 'rxjs';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { CategoriesApiService } from '../../../categories/services/categories-api';
import { ProductApiService } from '../../services/product-api';
import { ConfirmationService } from 'primeng/api';

describe('CreateProduct', () => {
  let component: CreateProduct;
  let fixture: ComponentFixture<CreateProduct>;

  const categoriesApiMock = {
    getAll: () => of([]),
    get: () => of({}),
  };

  const productApiMock = {
    create: () => of({}),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreateProduct, RouterTestingModule, ReactiveFormsModule, NoopAnimationsModule],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParamMap: convertToParamMap({}),
            },
          },
        },
        { provide: CategoriesApiService, useValue: categoriesApiMock },
        { provide: ProductApiService, useValue: productApiMock },
        Title,
        ConfirmationService,
      ],
    })
      .overrideTemplate(CreateProduct, '<div></div>')
      .compileComponents();

    fixture = TestBed.createComponent(CreateProduct);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
