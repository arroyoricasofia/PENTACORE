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

  describe('Customer Return Order handling', () => {
    beforeEach(() => {
      const returnOrder = {
        id: 'ret-123',
        name: 'RET-1-20260922',
        type: InventoryOrderType.RETURN,
        status: InventoryOrderStatus.PENDING,
        warehouseId: 'w-1',
        warehouse: { id: 'w-1', name: 'Bulacan Warehouse' },
        refundRequest: {
          id: 1,
          customer: {
            id: 'c-1',
            firstName: 'Armand',
            lastName: 'De Jesus',
            email: 'owner@gmail.com',
          },
        },
        items: [],
      };
      component['mapOrder'](returnOrder as unknown as Parameters<typeof component['mapOrder']>[0]);
    });

    it('should correctly classify order as Customer Return and not Transfer Order', () => {
      expect(component.isReturnOrder).toBe(true);
      expect(component.isPurchaseOrder).toBe(false);
      expect(component.isTransferOrder).toBe(false);
    });

    it('should not display transfer dispatch warning banner for customer returns', () => {
      expect(component.isTransferAwaitingDispatch).toBe(false);
      expect(component.statusLabel).toBe('Pending');
    });

    it('should allow confirming receipt when return order is in PENDING status', () => {
      expect(component.canConfirmOrder).toBe(true);
    });

    it('should format source label with customer full name', () => {
      expect(component.order?.source).toBe('Armand De Jesus');
    });

    it('should return human-friendly returnReference', () => {
      expect(component.returnReference).toBe('RET-1-20260922');
    });

    it('should fallback to Customer Return when customer information is not available', () => {
      const returnOrderWithoutCustomer = {
        id: 'ret-124',
        name: '',
        type: InventoryOrderType.RETURN,
        status: InventoryOrderStatus.PENDING,
        warehouseId: 'w-1',
        warehouse: { id: 'w-1', name: 'Bulacan Warehouse' },
        refundRequest: { id: 2 },
        items: [],
      };
      component['mapOrder'](returnOrderWithoutCustomer as unknown as Parameters<typeof component['mapOrder']>[0]);
      expect(component.order?.source).toBe('Customer Return');
      expect(component.returnReference).toBe('RET-2');
    });
  });
});
