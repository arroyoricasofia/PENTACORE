import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ConfirmationService, MessageService } from 'primeng/api';
import { DeliverySettingsPage } from './delivery-settings-page';
import { ShippingSettingsApiService } from '../../services/shipping-settings-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { AuthService } from '../../../../core/services/auth-service';

describe('DeliverySettingsPage', () => {
  let component: DeliverySettingsPage;
  let fixture: ComponentFixture<DeliverySettingsPage>;

  const shippingApiMock = {
    getShippingZones: () =>
      of({
        data: [],
        meta: {
          total: 0,
          perPage: 100,
          currentPage: 1,
          lastPage: 1,
          firstPage: 1,
          firstPageUrl: '',
          lastPageUrl: '',
          nextPageUrl: null,
          previousPageUrl: null,
        },
      }),
    updateShippingZone: () => of({}),
    deleteShippingZone: () => of(void 0),
  };

  const warehouseApiMock = {
    getAll: () => of([]),
  };

  const authServiceMock = {
    hasPermission: () => true,
    currentUser: () => null,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DeliverySettingsPage],
      providers: [
        provideRouter([]),
        { provide: ShippingSettingsApiService, useValue: shippingApiMock },
        { provide: WarehouseApiService, useValue: warehouseApiMock },
        { provide: AuthService, useValue: authServiceMock },
        ConfirmationService,
        MessageService,
      ],
    })
      .overrideTemplate(DeliverySettingsPage, '<div></div>')
      .compileComponents();

    fixture = TestBed.createComponent(DeliverySettingsPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
