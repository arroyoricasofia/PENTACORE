import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { CreatePurchaseOrderPage } from './create-purchase-order-page';
import { PurchaseRequisitionsApiService } from '../../services/purchase-requisitions-api.service';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { InventoryApiService } from '../../../inventory/services/inventory-api';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ConfirmationService, MessageService } from 'primeng/api';
import { vi } from 'vitest';

describe('CreatePurchaseOrderPage', () => {
  let component: CreatePurchaseOrderPage;
  let fixture: ComponentFixture<CreatePurchaseOrderPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreatePurchaseOrderPage],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        Title,
        ConfirmationService,
        MessageService,
        {
          provide: PurchaseRequisitionsApiService,
          useValue: { createRequisition: vi.fn().mockReturnValue(of({})) },
        },
        {
          provide: WarehouseApiService,
          useValue: { getAll: vi.fn().mockReturnValue(of([])) },
        },
        {
          provide: InventoryApiService,
          useValue: { get: vi.fn().mockReturnValue(of({})) },
        },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(CreatePurchaseOrderPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  }, 30000);
});
