import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { PurchaseOrdersPage } from './purchase-orders-page';
import { PurchaseRequisitionsApiService } from '../../services/purchase-requisitions-api.service';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';

describe('PurchaseOrdersPage', () => {
  let component: PurchaseOrdersPage;
  let fixture: ComponentFixture<PurchaseOrdersPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PurchaseOrdersPage],
      providers: [
        provideRouter([]),
        {
          provide: PurchaseRequisitionsApiService,
          useValue: {
            getRequisitions: () =>
              of({
                data: [],
                meta: { total: 0 },
                pendingCount: 0,
              }),
          },
        },
        { provide: WarehouseApiService, useValue: { getAll: () => of([]) } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PurchaseOrdersPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize with payment status options and default to all', () => {
    expect(component.selectedPaymentStatus).toBe('all');
    expect(component.paymentStatusOptions).toEqual([
      { label: 'All Payments', value: 'all' },
      { label: 'Unpaid', value: 'unpaid' },
      { label: 'Paid', value: 'paid' },
    ]);
  });

  it('should return correct payment status label', () => {
    expect(component.getPaymentStatusLabel('all')).toBe('All Payments');
    expect(component.getPaymentStatusLabel('unpaid')).toBe('Unpaid');
    expect(component.getPaymentStatusLabel('paid')).toBe('Paid');
    expect(component.getPaymentStatusLabel('unknown')).toBe('All Payments');
  });

  it('should set isLoading to false after loading requisitions', () => {
    expect(component.isLoading).toBe(false);
  });
});

