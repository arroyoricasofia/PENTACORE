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
import { Category, SubCategory } from '@pentacore/models';

describe('ShopPage', () => {
  let component: ShopPage;
  let fixture: ComponentFixture<ShopPage>;

  const mockStore = {
    loading: signal(false),
    initialized: signal(true),
    rateLimitedUntil: signal<Date | null>(null),
    isAppending: signal(false),
    products: signal([]),
    fastProducts: signal([]),
    slowProducts: signal([]),
    category: signal<string | null>(null),
    subCategory: signal<string | null>(null),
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
    categories: signal<Category[]>([]),
    loading: signal(false),
    getCategories: () => of([]),
    loadCategories: () => of([]),
    getSubCategories: () => of([]),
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
    mockCategoryApi.categories.set([]);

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

  it('should select category chip and close mobile category dropdown', () => {
    component.isCategoryDropdownOpen = true;
    component.selectCategoryChip('marine-plywood');

    expect(mockStore.setCategory).toHaveBeenCalledWith('marine-plywood');
    expect(component.isCategoryDropdownOpen).toBe(false);
  });

  it('should toggle category chip to null when clicked again', () => {
    mockStore.category.set('marine-plywood');
    component.selectCategoryChip('marine-plywood');

    expect(mockStore.setCategory).toHaveBeenCalledWith(null);
    mockStore.category.set(null);
  });

  it('should scroll category chips left and right when categoryChipsTrack is present', () => {
    const scrollBySpy = vi.fn();
    component.categoryChipsTrack = {
      nativeElement: {
        scrollBy: scrollBySpy,
      } as unknown as HTMLElement,
    };

    component.scrollCategoryChips('left');
    expect(scrollBySpy).toHaveBeenCalledWith({ left: -220, behavior: 'smooth' });

    component.scrollCategoryChips('right');
    expect(scrollBySpy).toHaveBeenCalledWith({ left: 220, behavior: 'smooth' });
  });

  it('should safely handle scrollCategoryChips when categoryChipsTrack is not present', () => {
    component.categoryChipsTrack = undefined;
    expect(() => component.scrollCategoryChips('left')).not.toThrow();
  });

  it('should compute selectedCategory reactively from store.category', () => {
    const mockCat = {
      id: 'cat-1',
      name: 'Marine Plywood',
      slug: 'marine-plywood',
      subCategories: [{ id: 'sub-1', name: 'Phenolic', slug: 'phenolic', categoryId: 'cat-1' }],
    } as unknown as Category;
    component.categories.set([mockCat]);

    mockStore.category.set('marine-plywood');
    expect(component.selectedCategory()).toEqual(mockCat);

    mockStore.category.set(null);
    expect(component.selectedCategory()).toBeNull();
  });

  it('should select and toggle subcategory chip', () => {
    component.selectSubCategoryChip('phenolic');
    expect(mockStore.setSubCategory).toHaveBeenCalledWith('phenolic');

    mockStore.subCategory.set('phenolic');
    component.selectSubCategoryChip('phenolic');
    expect(mockStore.setSubCategory).toHaveBeenCalledWith(null);
    mockStore.subCategory.set(null);
  });

  it('should scroll subcategory chips left and right when subCategoryChipsTrack is present', () => {
    const scrollBySpy = vi.fn();
    component.subCategoryChipsTrack = {
      nativeElement: {
        scrollBy: scrollBySpy,
      } as unknown as HTMLElement,
    };

    component.scrollSubCategoryChips('left');
    expect(scrollBySpy).toHaveBeenCalledWith({ left: -180, behavior: 'smooth' });

    component.scrollSubCategoryChips('right');
    expect(scrollBySpy).toHaveBeenCalledWith({ left: 180, behavior: 'smooth' });
  });

  it('should safely handle scrollSubCategoryChips when subCategoryChipsTrack is not present', () => {
    component.subCategoryChipsTrack = undefined;
    expect(() => component.scrollSubCategoryChips('left')).not.toThrow();
  });

  it('should toggle onCategorySelect properly on desktop', () => {
    const cat = { id: 'c1', name: 'MDF', slug: 'mdf' } as unknown as Category;

    component.onCategorySelect(cat);
    expect(mockStore.setCategory).toHaveBeenCalledWith('mdf');

    mockStore.category.set('mdf');
    component.onCategorySelect(cat);
    expect(mockStore.setCategory).toHaveBeenCalledWith(null);

    mockStore.category.set('mdf');
    mockStore.subCategory.set('sub-mdf');
    component.onCategorySelect(cat);
    expect(mockStore.setSubCategory).toHaveBeenCalledWith(null);

    mockStore.category.set(null);
    mockStore.subCategory.set(null);
  });

  it('should toggle onSubCategorySelect properly on desktop', () => {
    const sub = { id: 's1', name: 'Film Faced', slug: 'film-faced', categoryId: 'c1' } as unknown as SubCategory;

    component.onSubCategorySelect(sub);
    expect(mockStore.setSubCategory).toHaveBeenCalledWith('film-faced');

    mockStore.subCategory.set('film-faced');
    component.onSubCategorySelect(sub);
    expect(mockStore.setSubCategory).toHaveBeenCalledWith(null);
    mockStore.subCategory.set(null);
  });
});
