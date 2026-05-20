import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { CreateWarehouse } from './create-warehouse';
import { AccountsApiService } from '../../../accounts/services/accounts-api';
import { WarehouseApiService } from '../../services/warehouse-api';
import { AddressApiService } from '../../../../shared/services/address-api';
import { AuthService } from '../../../../core/services/auth-service';
import { ConfirmationService } from 'primeng/api';

describe('CreateWarehouse', () => {
  let component: CreateWarehouse;
  let fixture: ComponentFixture<CreateWarehouse>;

  const accountsApiMock = {
    getAll: () => of([]),
    getNames: () => of([]),
  };

  const warehouseApiMock = {
    getById: () => of({}),
    create: () => of({ id: 'warehouse-id' }),
    update: () => of({ id: 'warehouse-id' }),
    assignStaff: () => of({}),
  };

  const authServiceMock = {
    currentUser: () => null,
  };

  const addressApiMock = {
    getCountries: () => of([]),
    getProvinces: () => of([]),
    getCitiesMunicipalities: () => of([]),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreateWarehouse],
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
        { provide: AccountsApiService, useValue: accountsApiMock },
        { provide: WarehouseApiService, useValue: warehouseApiMock },
        { provide: AddressApiService, useValue: addressApiMock },
        { provide: AuthService, useValue: authServiceMock },
        ConfirmationService,
      ],
    })
      .overrideTemplate(CreateWarehouse, '<div></div>')
      .compileComponents();

    fixture = TestBed.createComponent(CreateWarehouse);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
