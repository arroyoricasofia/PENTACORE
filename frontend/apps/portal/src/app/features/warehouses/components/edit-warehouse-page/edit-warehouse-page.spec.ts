import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { EditWarehousePage } from './edit-warehouse-page';
import { WarehouseApiService } from '../../services/warehouse-api';
import { AddressApiService } from '../../../../shared/services/address-api';
import { AuthService } from '../../../../core/services/auth-service';
import { ConfirmationService } from 'primeng/api';

describe('EditWarehousePage', () => {
  let component: EditWarehousePage;
  let fixture: ComponentFixture<EditWarehousePage>;

  const warehouseApiMock = {
    getById: () => of({}),
    update: () => of({ id: 'warehouse-id' }),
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
      imports: [EditWarehousePage],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ warehouse_id: 'test-id' }),
              queryParamMap: convertToParamMap({}),
            },
          },
        },
        { provide: WarehouseApiService, useValue: warehouseApiMock },
        { provide: AddressApiService, useValue: addressApiMock },
        { provide: AuthService, useValue: authServiceMock },
        ConfirmationService,
      ],
    })
      .overrideTemplate(EditWarehousePage, '<div></div>')
      .compileComponents();

    fixture = TestBed.createComponent(EditWarehousePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
