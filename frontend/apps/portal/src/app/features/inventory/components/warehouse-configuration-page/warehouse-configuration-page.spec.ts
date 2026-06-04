import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { NO_ERRORS_SCHEMA, signal } from '@angular/core';

import { WarehouseConfigurationPage } from './warehouse-configuration-page';
import { InventoryStore } from '../../store/inventory.store';
import { CategoriesStore } from '../../../categories/categories/categories-store';
import { InventoryApiService } from '../../services/inventory-api';
import { CategoriesApiService } from '../../../categories/services/categories-api';
import { AuthService } from '../../../../core/services/auth-service';
import { vi } from 'vitest';
import { of } from 'rxjs';
import { ConfirmationService } from 'primeng/api';

describe('WarehouseConfigurationPage', () => {
  let component: WarehouseConfigurationPage;
  let fixture: ComponentFixture<WarehouseConfigurationPage>;

  const inventoryStoreMock = {
    items: signal([]),
    loading: signal(false),
    pageSize: signal(10),
    page: signal(1),
    totalRecords: signal(0),
    loadParams: signal({ warehouseId: null, params: {} }),
    apiParams: signal({}),
    hasItems: signal(false),
    isGlobalView: signal(true),
    currentPage: signal(1),
    lastPage: signal(1),
    summary: signal(null),
    meta: signal(null),
    error: signal(null),
    warehouseId: signal(null),
    query: signal(''),
    category: signal(null),
    subCategory: signal(null),
    status: signal(null),
    load: vi.fn(),
    patch: vi.fn(),
    updateThreshold: vi.fn(),
    toggleAvailability: vi.fn(),
    setWarehouseId: vi.fn(),
  };

  const categoriesStoreMock = {
    tree: signal([]),
    categories: signal([]),
    loading: signal(false),
    error: signal(null),
    loadAll: vi.fn(),
    refresh: vi.fn(),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WarehouseConfigurationPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        { provide: InventoryStore, useValue: inventoryStoreMock },
        { provide: CategoriesStore, useValue: categoriesStoreMock },
        {
          provide: InventoryApiService,
          useValue: { getAll: () => of({ data: [], meta: {}, summary: {} }) },
        },
        { provide: CategoriesApiService, useValue: { getAll: () => of([]) } },
        {
          provide: AuthService,
          useValue: { isWarehouseRestricted: signal(false), allowedWarehouseIds: signal([]) },
        },
        ConfirmationService,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(WarehouseConfigurationPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
