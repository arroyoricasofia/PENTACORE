import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { EditSuppliersPage } from './edit-suppliers-page';
import { SupplierApiService } from '../../services/supplier-api';
import { AddressApiService } from '../../../../shared/services/address-api';
import { AuthService } from '../../../../core/services/auth-service';
import { ConfirmationService } from 'primeng/api';

describe('EditSuppliersPage', () => {
  let component: EditSuppliersPage;
  let fixture: ComponentFixture<EditSuppliersPage>;

  const supplierApiMock = {
    get: () => of({}),
    update: () => of({}),
  };

  const addressApiMock = {
    getCountries: () => of([]),
    getProvinces: () => of([]),
    getCitiesMunicipalities: () => of([]),
  };

  const authServiceMock = {
    currentUser: () => null,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EditSuppliersPage],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({}),
              queryParamMap: convertToParamMap({}),
            },
          },
        },
        { provide: SupplierApiService, useValue: supplierApiMock },
        { provide: AddressApiService, useValue: addressApiMock },
        { provide: AuthService, useValue: authServiceMock },
        ConfirmationService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(EditSuppliersPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
