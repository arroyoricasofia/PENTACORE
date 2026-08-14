import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { SuppliersPage } from './suppliers-page';
import { SupplierApiService } from '../../services/supplier-api';
import { AuthService } from '../../../../core/services/auth-service';

describe('SuppliersPage', () => {
  let component: SuppliersPage;
  let fixture: ComponentFixture<SuppliersPage>;

  const supplierApiMock = {
    getAll: () => of({ suppliers: [], meta: { total: 0 } }),
    delete: () => of({}),
    restore: () => of({}),
  };

  const authServiceMock = {
    currentUser: () => null,
    hasPermission: () => true,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SuppliersPage],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        {
          provide: ActivatedRoute,
          useValue: {
            queryParams: of({}),
            snapshot: {
              paramMap: convertToParamMap({}),
              queryParamMap: convertToParamMap({}),
            },
          },
        },
        { provide: SupplierApiService, useValue: supplierApiMock },
        { provide: AuthService, useValue: authServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SuppliersPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
