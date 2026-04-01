import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NO_ERRORS_SCHEMA } from '@angular/core';

import { ProductsPage } from './products-page';
import { ProductsStore } from '../../store/products.store';
import { CategoriesStore } from '../../../categories/categories/categories-store';

import { signal } from '@angular/core';
import { vi } from 'vitest';
import { ConfirmationService, MessageService } from 'primeng/api';

describe('ProductsPage', () => {
  let component: ProductsPage;
  let fixture: ComponentFixture<ProductsPage>;

  const productsStoreMock = {
    products: signal([]),
    loading: signal(false),
    query: signal(''),
    category: signal(null),
    subCategory: signal(null),
    status: signal([]),
    page: signal(1),
    pageSize: signal(10),
    apiParams: signal({ page: 1, page_size: 10 }),
    totalRecords: signal(0),
    hasProducts: signal(false),
    load: vi.fn(),
    setQuery: vi.fn(),
    setCategory: vi.fn(),
    setSubCategory: vi.fn(),
    setStatus: vi.fn(),
    setPageSize: vi.fn(),
    setPage: vi.fn(),
    removeProduct: vi.fn(),
  };

  const categoriesStoreMock = {
    tree: signal([]),
    load: vi.fn(),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductsPage],
      providers: [
        provideRouter([]),
        { provide: CategoriesStore, useValue: categoriesStoreMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
    .overrideComponent(ProductsPage, {
      set: {
        providers: [
          { provide: ProductsStore, useValue: productsStoreMock },
          ConfirmationService,
          MessageService,
        ]
      }
    })
    .compileComponents();

    fixture = TestBed.createComponent(ProductsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
