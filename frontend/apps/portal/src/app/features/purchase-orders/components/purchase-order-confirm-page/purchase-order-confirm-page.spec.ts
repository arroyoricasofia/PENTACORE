import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { PurchaseOrderConfirmPage } from './purchase-order-confirm-page';
import { PurchaseRequisitionsApiService } from '../../services/purchase-requisitions-api.service';
import { PurchaseOrderApiService } from '../../../receiving/services/purchase-order-api';
import { InventoryApiService } from '../../../inventory/services/inventory-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { ConfirmationService } from 'primeng/api';

describe('PurchaseOrderConfirmPage', () => {
  let component: PurchaseOrderConfirmPage;
  let fixture: ComponentFixture<PurchaseOrderConfirmPage>;

  beforeEach(async () => {
    const mockActivatedRoute = {
      snapshot: { paramMap: { get: () => null } },
    };

    await TestBed.configureTestingModule({
      imports: [PurchaseOrderConfirmPage],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
        { provide: PurchaseRequisitionsApiService, useValue: { getRequisition: () => of(null) } },
        { provide: PurchaseOrderApiService, useValue: { create: () => of({ id: 'po-1' }) } },
        {
          provide: InventoryApiService,
          useValue: { get: () => of({ good: 0, semiDamaged: 0, damaged: 0, reserved: 0 }) },
        },
        { provide: WarehouseApiService, useValue: { getAll: () => of([]) } },
        ConfirmationService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PurchaseOrderConfirmPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
