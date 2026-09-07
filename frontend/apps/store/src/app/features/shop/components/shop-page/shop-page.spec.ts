import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { vi, describe, it, beforeEach, expect } from 'vitest';
import { ShopPage } from './shop-page';
import { ProductsStore } from '../../store/products.store';
import { ShopCategoryApi } from '../../services/shop-category-api';
import { Router, provideRouter } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import {ComponentFixture, TestBed} from '@angular/core/testing';

describe('ShopPage', () => {
  let component: ShopPage;
  let fixture: ComponentFixture<ShopPage>;

  const mockStore = {
    loading: signal(false),
    initialized: signal(true),
    isAppending: signal(false),
    products: signal([]),
    fastProducts: signal([]),
    slowProducts: signal([]),
    category: signal(null),
    subCategory: signal(null),
    query: signal(''),
    page: signal(1),
    pageSize: signal(10),
    totalRecords: signal(0),
    meta: signal(null),
    loadTrigger: signal({ params: {}, seed: 0 }),
    error: signal(null),
    load: vi.fn(),
    loadMore: vi.fn(),
    setCategory: vi.fn(),
    setSubCategory: vi.fn(),
    setPage: vi.fn(),
    resetFilters: vi.fn(),
  };

  const mockCategoryApi = {
    getCategories: () => of([]),
  };

  const mockRouter = {
    navigate: vi.fn(),
    events: of(),
  };

  const mockMessageService = {
    add: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    await TestBed.configureTestingModule({
      imports: [ShopPage],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        { provide: ProductsStore, useValue: mockStore },
        { provide: ShopCategoryApi, useValue: mockCategoryApi },
        { provide: Router, useValue: mockRouter },
        { provide: MessageService, useValue: mockMessageService },
        ConfirmationService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ShopPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
