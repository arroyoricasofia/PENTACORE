import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';

import { CategoriesPage, AppCategory } from './categories-page';

import { Title } from '@angular/platform-browser';
import { of } from 'rxjs';
import { CategoriesApiService } from '../../services/categories-api';
import { ConfirmationService } from 'primeng/api';

describe('CategoriesPage', () => {
  let component: CategoriesPage;
  let fixture: ComponentFixture<CategoriesPage>;

  const categoriesApiMock = {
    getAll: () => of([]),
    get: () => of({}),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CategoriesPage, RouterTestingModule],
      providers: [
        { provide: CategoriesApiService, useValue: categoriesApiMock },
        Title,
        ConfirmationService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CategoriesPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('hasSubcategories', () => {
    it('should return true if subCategories array has items', () => {
      const category = {
        id: 1,
        name: 'Roofing',
        subCategories: [{ id: 10, name: 'Tiles' }],
      } as unknown as AppCategory;
      expect(component.hasSubcategories(category)).toBe(true);
    });

    it('should return false if subCategories is empty or undefined', () => {
      const categoryWithEmptySubs = {
        id: 2,
        name: 'Cement',
        subCategories: [],
      } as unknown as AppCategory;
      const categoryWithNoSubs = {
        id: 3,
        name: 'Steel',
      } as unknown as AppCategory;
      expect(component.hasSubcategories(categoryWithEmptySubs)).toBe(false);
      expect(component.hasSubcategories(categoryWithNoSubs)).toBe(false);
    });
  });

  describe('toggleCategory', () => {
    it('should toggle expanded if category has subcategories', () => {
      const category = {
        id: 1,
        name: 'Roofing',
        subCategories: [{ id: 10, name: 'Tiles' }],
        expanded: false,
      } as unknown as AppCategory;
      component.toggleCategory(category);
      expect(category.expanded).toBe(true);

      component.toggleCategory(category);
      expect(category.expanded).toBe(false);
    });

    it('should not toggle expanded if category has no subcategories', () => {
      const category = {
        id: 2,
        name: 'Cement',
        subCategories: [],
        expanded: false,
      } as unknown as AppCategory;
      component.toggleCategory(category);
      expect(category.expanded).toBe(false);
    });
  });
});
