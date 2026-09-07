import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { SupplierDetailsPage } from './supplier-details-page';
import { SupplierApiService } from '../../services/supplier-api';
import { CategoriesApiService } from '../../../categories/services/categories-api';
import { AuthService } from '../../../../core/services/auth-service';
import { ConfirmationService } from 'primeng/api';
import { PurchaseOrderType } from '@pentacore/models';

describe('SupplierDetailsPage', () => {
  let component: SupplierDetailsPage;
  let fixture: ComponentFixture<SupplierDetailsPage>;

  const supplierApiMock = {
    get: () =>
      of({
        id: 'supp-1',
        name: 'Test Supplier',
        email: 'test@example.com',
        phoneNumber: '09123456789',
        purchaseType: PurchaseOrderType.BACKORDER,
        address: {
          country: { name: 'Philippines' },
          province: 'Metro Manila',
          cityMunicipality: 'Quezon City',
          addressLine: '123 Test St',
        },
      }),
    indexSupplierStocks: () =>
      of({
        supplierStocks: [],
        meta: { total: 0, perPage: 10, currentPage: 1, lastPage: 1, firstPage: 1 },
      }),
    saveSupplierStocks: () =>
      of({
        message: 'Commitments updated successfully',
        lastUpdated: new Date().toISOString(),
        lastUpdatedBy: 'Test User',
      }),
    delete: () => of(undefined),
  };

  const categoriesApiMock = {
    getAll: () => of([]),
    getSubCategories: () => of([]),
  };

  const authServiceMock = {
    currentUser: () => null,
    hasPermission: () => true,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SupplierDetailsPage],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ supplier_id: 'supp-1' }),
              queryParamMap: convertToParamMap({}),
            },
            queryParams: of({}),
          },
        },
        { provide: SupplierApiService, useValue: supplierApiMock },
        { provide: CategoriesApiService, useValue: categoriesApiMock },
        { provide: AuthService, useValue: authServiceMock },
        ConfirmationService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SupplierDetailsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
