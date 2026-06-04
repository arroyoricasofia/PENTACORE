import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';

import { CategoriesPage } from './categories-page';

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
});
