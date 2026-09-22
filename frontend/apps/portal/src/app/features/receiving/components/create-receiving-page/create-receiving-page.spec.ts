import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of } from 'rxjs';
import { describe, it, expect, beforeEach, vi } from 'vitest';

import { CreateReceivingPage } from './create-receiving-page';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { TransferOrderApiService } from '../../services/transfer-order-api';
import { InventoryApiService } from '../../../inventory/services/inventory-api';
import { MessageService, ConfirmationService, Confirmation } from 'primeng/api';
import { SupplyType } from '@pentacore/models';
import { Title } from '@angular/platform-browser';

describe('CreateReceivingPage', () => {
  let component: CreateReceivingPage;
  let fixture: ComponentFixture<CreateReceivingPage>;
  let transferCreateSpy: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    const mockWarehouseApi = {
      getAll: vi.fn(() => of([])),
    };

    const mockTransferOrderApi = {
      create: vi.fn(() => of({ id: 'to-1' })),
    };

    const mockInventoryApi = {
      get: vi.fn(() => of({ good: 10, semiDamaged: 0, damaged: 0, reserved: 0 })),
      getAll: vi.fn(() => of({ data: [], meta: {} })),
    };

    await TestBed.configureTestingModule({
      imports: [CreateReceivingPage],
      providers: [
        provideRouter([]),
        provideAnimationsAsync('noop'),
        { provide: WarehouseApiService, useValue: mockWarehouseApi },
        { provide: TransferOrderApiService, useValue: mockTransferOrderApi },
        { provide: InventoryApiService, useValue: mockInventoryApi },
        MessageService,
        ConfirmationService,
        Title,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(CreateReceivingPage);
    component = fixture.componentInstance;

    const confirmService = TestBed.inject(ConfirmationService);
    vi.spyOn(confirmService, 'confirm').mockImplementation((config: Confirmation) => {
      if (config.accept) config.accept();
      return confirmService;
    });

    transferCreateSpy = mockTransferOrderApi.create as ReturnType<typeof vi.fn>;

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize minDate to start of today', () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    expect(component.minDate.getTime()).toBe(today.getTime());
  });

  it('should create transfer order on confirm when form is valid', () => {
    component.selectedWarehouse = 'warehouse-a';
    component.selectedSource = 'warehouse-b';
    component.expectedArrival = new Date(Date.now() + 86400000);
    component.orderNote = 'test note';
    component.items = [
      {
        rowId: '1',
        variationId: 10,
        inventoryId: 100,
        productName: 'Product 1',
        variant: 'Variant A',
        sku: 'SKU-1',
        amount: 2,
        unit: 'Units',
        supplyType: SupplyType.GOOD,
        previousSupplyType: SupplyType.GOOD,
        isDisabled: false,
        destinationStock: { good: 0, semiDamaged: 0, damaged: 0, reserved: 0 },
        sourceStock: { good: 10, semiDamaged: 0, damaged: 0, reserved: 0 },
      },
    ];

    component.onConfirm();

    expect(transferCreateSpy).toHaveBeenCalled();
  });

  it('should reject expected arrival date earlier than minDate (today)', () => {
    component.selectedWarehouse = 'warehouse-a';
    component.selectedSource = 'warehouse-b';
    // Set expectedArrival to yesterday
    component.expectedArrival = new Date(Date.now() - 86400000 * 2);
    component.items = [
      {
        rowId: '1',
        variationId: 10,
        inventoryId: 100,
        productName: 'Product 1',
        variant: 'Variant A',
        sku: 'SKU-1',
        amount: 2,
        unit: 'Units',
        supplyType: SupplyType.GOOD,
        previousSupplyType: SupplyType.GOOD,
        isDisabled: false,
        destinationStock: { good: 0, semiDamaged: 0, damaged: 0, reserved: 0 },
        sourceStock: { good: 10, semiDamaged: 0, damaged: 0, reserved: 0 },
      },
    ];

    component.onConfirm();

    expect(component.isArrivalInvalid).toBe(true);
    expect(component.arrivalErrorMessage).toBe('Expected arrival date cannot be earlier than today');
    expect(component.isFormValid).toBe(false);
    expect(transferCreateSpy).not.toHaveBeenCalled();
  });
});
