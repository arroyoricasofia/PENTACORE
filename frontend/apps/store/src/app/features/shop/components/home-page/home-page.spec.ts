import { TestBed } from '@angular/core/testing';
import { ComponentFixture } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { vi, describe, it, beforeEach, expect } from 'vitest';
import { HomePage } from './home-page';
import { ProductsStore } from '../../store/products.store';
import { ShopCategoryApi } from '../../services/shop-category-api';
import { Router, provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';

describe('HomePage', () => {
  let component: HomePage;
  let fixture: ComponentFixture<HomePage>;

  const mockStore = {
    loading: signal(false),
    isAppending: signal(false),
    products: signal([]),
    fastProducts: signal([]),
    slowProducts: signal([]),
    category: signal(null),
    subCategory: signal(null),
    meta: signal(null),
    loadTrigger: signal({ params: {}, seed: 0 }),
    error: signal(null),
    load: vi.fn(),
    loadMore: vi.fn(),
    setCategory: vi.fn(),
    setSubCategory: vi.fn(),
    resetFilters: vi.fn(),
  };

  const mockCategoryApi = {
    getCategories: () => of([]),
  };

  const mockRouter = {
    navigate: vi.fn(),
  };

  const mockMessageService = {
    add: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    await TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
      ],
    })
      .overrideComponent(HomePage, {
        set: {
          providers: [
            { provide: ProductsStore, useValue: mockStore },
            { provide: ShopCategoryApi, useValue: mockCategoryApi },
            { provide: Router, useValue: mockRouter },
            { provide: MessageService, useValue: mockMessageService },
          ],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(HomePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});