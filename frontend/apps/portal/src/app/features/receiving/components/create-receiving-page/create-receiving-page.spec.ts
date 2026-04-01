import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of } from 'rxjs';

import { CreateReceivingPage } from './create-receiving-page';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { PurchaseOrderApiService } from '../../services/purchase-order-api';
import { TransferOrderApiService } from '../../services/transfer-order-api';
import { InventoryApiService } from '../../../inventory/services/inventory-api';
import { MessageService, ConfirmationService, Confirmation } from 'primeng/api';

describe('CreateReceivingPage', () => {
  let component: CreateReceivingPage;
  let fixture: ComponentFixture<CreateReceivingPage>;

  beforeEach(async () => {
    const mockWarehouseApi = {
      getAll: () => of([]),
    };

    const mockPurchaseOrderApi = {
      create: () => of({ id: 'po-1' }),
    };

    const mockTransferOrderApi = {
      create: () => of({ id: 'to-1' }),
    };

    const mockInventoryApi = {
      get: () => of({ good: 10, semiDamaged: 0, damaged: 0, reserved: 0 }),
    };

    const mockMessageService = {
      add: () => void 0,
    };

    const mockConfirmationService = {
      confirm: (config: Confirmation) => config.accept?.(),
    };

    await TestBed.configureTestingModule({
      imports: [CreateReceivingPage],
      providers: [
        provideRouter([]),
        provideAnimationsAsync('noop'),
        { provide: WarehouseApiService, useValue: mockWarehouseApi },
        { provide: PurchaseOrderApiService, useValue: mockPurchaseOrderApi },
        { provide: TransferOrderApiService, useValue: mockTransferOrderApi },
        { provide: InventoryApiService, useValue: mockInventoryApi },
        { provide: MessageService, useValue: mockMessageService },
        { provide: ConfirmationService, useValue: mockConfirmationService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(CreateReceivingPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
