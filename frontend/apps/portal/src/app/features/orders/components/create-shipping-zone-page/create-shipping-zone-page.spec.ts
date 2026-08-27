import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ConfirmationService, MessageService } from 'primeng/api';
import { CreateShippingZonePage } from './create-shipping-zone-page';
import { AddressApiService } from '../../../../shared/services/address-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { ShippingSettingsApiService } from '../../services/shipping-settings-api';
import { AuthService } from '../../../../core/services/auth-service';

describe('CreateShippingZonePage', () => {
  let component: CreateShippingZonePage;
  let fixture: ComponentFixture<CreateShippingZonePage>;

  const addressApiMock = {
    getProvinces: () => of([]),
    getCitiesMunicipalities: () => of([]),
  };

  const warehouseApiMock = {
    getAll: () => of([]),
  };

  const shippingApiMock = {
    getAssignedCities: () => of([]),
    createShippingZone: () => of({ id: 1 }),
  };

  const authServiceMock = {
    hasPermission: () => true,
    currentUser: () => null,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreateShippingZonePage],
      providers: [
        provideRouter([]),
        { provide: AddressApiService, useValue: addressApiMock },
        { provide: WarehouseApiService, useValue: warehouseApiMock },
        { provide: ShippingSettingsApiService, useValue: shippingApiMock },
        { provide: AuthService, useValue: authServiceMock },
        ConfirmationService,
        MessageService,
      ],
    })
      .overrideTemplate(CreateShippingZonePage, '<div></div>')
      .compileComponents();

    fixture = TestBed.createComponent(CreateShippingZonePage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
