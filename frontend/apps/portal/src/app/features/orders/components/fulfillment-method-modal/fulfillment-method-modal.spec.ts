import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FulfillmentMethodModal } from './fulfillment-method-modal';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { OrdersFulfillmentApiService } from '../../services/orders-fulfillment-api';
import { of } from 'rxjs';

describe('FulfillmentMethodModal', () => {
  let component: FulfillmentMethodModal;
  let fixture: ComponentFixture<FulfillmentMethodModal>;

  beforeEach(async () => {
    const mockWarehouseApi = {
      getAll: () => of([]),
    };

    const mockFulfillmentApi = {
      getWarehousesWithStock: () => of([]),
      getDeliveryAddresses: () => of([]),
    };

    await TestBed.configureTestingModule({
      imports: [FulfillmentMethodModal],
      providers: [
        provideAnimationsAsync('noop'),
        { provide: WarehouseApiService, useValue: mockWarehouseApi },
        { provide: OrdersFulfillmentApiService, useValue: mockFulfillmentApi },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FulfillmentMethodModal);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
