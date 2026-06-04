import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of } from 'rxjs';

import { ReceivingDetailsPage } from './receiving-details-page';
import { InventoryOrderApiService } from '../../services/inventory-order-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { PurchaseOrderApiService } from '../../services/purchase-order-api';
import { TransferOrderApiService } from '../../services/transfer-order-api';
import { InventoryOrderType, InventoryOrderStatus } from '@pentacore/models';
import { ConfirmationService } from 'primeng/api';

describe('ReceivingDetailsPage', () => {
  let component: ReceivingDetailsPage;
  let fixture: ComponentFixture<ReceivingDetailsPage>;

  beforeEach(async () => {
    const mockInventoryOrderApi = {
      get: () =>
        of({
          id: '1',
          type: InventoryOrderType.PURCHASE,
          status: InventoryOrderStatus.PENDING,
          warehouseId: 'w-1',
          name: 'PO-1',
          items: [],
        }),
    };

    const mockWarehouseApi = {
      getAll: () => of([]),
    };

    const mockPurchaseOrderApi = {
      update: () => of({}),
    };

    const mockTransferOrderApi = {
      update: () => of({}),
    };

    await TestBed.configureTestingModule({
      imports: [ReceivingDetailsPage],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        { provide: InventoryOrderApiService, useValue: mockInventoryOrderApi },
        { provide: WarehouseApiService, useValue: mockWarehouseApi },
        { provide: PurchaseOrderApiService, useValue: mockPurchaseOrderApi },
        { provide: TransferOrderApiService, useValue: mockTransferOrderApi },
        ConfirmationService,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(ReceivingDetailsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
