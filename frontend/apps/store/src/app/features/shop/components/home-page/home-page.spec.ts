import { TestBed } from '@angular/core/testing';
import { ComponentFixture } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { vi, describe, it, beforeEach, expect } from 'vitest';
import { HomePage } from './home-page';
import { ProductsStore } from '../../store/products.store';
import { ShopCategoryApi } from '../../services/shop-category-api';
import { Router } from '@angular/router';

const mockStore = {
  loading: signal(false),
  products: signal([]),
  category: signal(null),
  subCategory: signal(null),
  loadTrigger: signal({ params: {}, seed: 0 }),
  load: vi.fn(),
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

describe('HomePage', () => {
  let component: HomePage;
  let fixture: ComponentFixture<HomePage>;

  beforeEach(async () => {
    vi.clearAllMocks();

    await TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [
        { provide: ProductsStore, useValue: mockStore },
        { provide: ShopCategoryApi, useValue: mockCategoryApi },
        { provide: Router, useValue: mockRouter },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HomePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});