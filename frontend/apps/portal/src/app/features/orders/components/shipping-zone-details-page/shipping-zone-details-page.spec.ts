import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ShippingZoneDetailsPage } from './shipping-zone-details-page';
import { AddressApiService } from '../../../../shared/services/address-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { ShippingSettingsApiService } from '../../services/shipping-settings-api';
import { AuthService } from '../../../../core/services/auth-service';

describe('ShippingZoneDetailsPage', () => {
  let component: ShippingZoneDetailsPage;
  let fixture: ComponentFixture<ShippingZoneDetailsPage>;

  const addressApiMock = {
    getProvinces: () => of([]),
    getCitiesMunicipalities: () => of([]),
  };

  const warehouseApiMock = {
    getAll: () => of([]),
  };

  const shippingApiMock = {
    getShippingZoneById: () =>
      of({
        id: 1,
        name: 'Zone 1',
        isActive: true,
        cityAssignments: [],
        rates: [],
      }),
    getAssignedCities: () => of([]),
    updateShippingZone: () => of({}),
    deleteShippingZone: () => of(void 0),
  };

  const authServiceMock = {
    hasPermission: () => true,
    currentUser: () => null,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ShippingZoneDetailsPage],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ id: '1' }),
              queryParamMap: convertToParamMap({}),
            },
          },
        },
        { provide: AddressApiService, useValue: addressApiMock },
        { provide: WarehouseApiService, useValue: warehouseApiMock },
        { provide: ShippingSettingsApiService, useValue: shippingApiMock },
        { provide: AuthService, useValue: authServiceMock },
        ConfirmationService,
        MessageService,
      ],
    })
      .overrideTemplate(ShippingZoneDetailsPage, '<div></div>')
      .compileComponents();

    fixture = TestBed.createComponent(ShippingZoneDetailsPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
