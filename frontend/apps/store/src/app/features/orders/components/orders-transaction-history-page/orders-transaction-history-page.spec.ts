import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { vi, describe, it, beforeEach, expect } from 'vitest';
import { CustomerOrder } from '@pentacore/models';
import { OrdersTransactionHistoryPage } from './orders-transaction-history-page';
import { OrdersApiService } from '../../services/orders-api.service';
import { ReturnsApiService } from '../../../returns/services/returns-api.service';

describe('OrdersTransactionHistoryPage', () => {
  let component: OrdersTransactionHistoryPage;
  let fixture: ComponentFixture<OrdersTransactionHistoryPage>;

  const mockOrdersApiService = {
    getOrder: vi.fn().mockReturnValue(of(null)),
  };

  const mockReturnsApiService = {
    getReturns: vi.fn().mockReturnValue(of({ data: [] })),
  };

  const mockActivatedRoute = {
    params: of({}),
    snapshot: {
      params: {},
      queryParams: {},
    },
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrdersTransactionHistoryPage],
      providers: [
        provideNoopAnimations(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
        { provide: OrdersApiService, useValue: mockOrdersApiService },
        { provide: ReturnsApiService, useValue: mockReturnsApiService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(OrdersTransactionHistoryPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should build chronological timeline events from statusHistory and paymentApprovals', () => {
    component.order = {
      id: 'order-123',
      trackingId: 'PC-2026-001',
      createdAt: '2026-08-15T08:00:00.000Z',
      statusHistory: [
        { status: 'processing', createdAt: '2026-08-15T09:00:00.000Z' },
        { status: 'for pickup', createdAt: '2026-08-15T10:00:00.000Z' },
      ],
      paymentApprovals: [
        { id: 789, status: 'APPROVED', createdAt: '2026-08-15T08:30:00.000Z' },
      ],
    } as unknown as CustomerOrder;

    const events = component.timelineEvents;
    expect(events.length).toBeGreaterThanOrEqual(4);
    expect(events[0].title).toBe('Order Placed');
    expect(events.some(e => e.title.includes('Proof of Payment') || e.title.includes('Payment Confirmed'))).toBe(true);
    expect(events.some(e => e.title === 'Order Preparing')).toBe(true);
    expect(events.some(e => e.title === 'Ready for Store Pickup')).toBe(true);
    expect(events[events.length - 1].isLatest).toBe(true);
  });

  it('should compute latestPaymentApprovalId correctly', () => {
    component.order = {
      id: 'order-123',
      paymentApprovals: [{ id: 999, status: 'APPROVED' }],
    } as unknown as CustomerOrder;

    expect(component.latestPaymentApprovalId).toBe('999');
    expect(component.hasTransactionDetails).toBe(true);
  });

  it('should compute displayStatus as Payment Under Review when approval is pending', () => {
    component.order = {
      id: 'order-123',
      status: 'pending payment',
      paymentApprovals: [{ id: 101, status: 'pending' }],
    } as unknown as CustomerOrder;

    expect(component.displayStatus.label).toBe('Payment Under Review');
    expect(component.displayStatus.key).toBe('payment-under-review');
  });

  it('should compute displayStatus as Awaiting Payment when no approval exists', () => {
    component.order = {
      id: 'order-123',
      status: 'pending payment',
      paymentApprovals: [],
    } as unknown as CustomerOrder;

    expect(component.displayStatus.label).toBe('Awaiting Payment');
    expect(component.displayStatus.key).toBe('pending-payment');
  });

  it('should correctly identify Warehouse Pickup vs Company Delivery regardless of casing/naming', () => {
    component.order = { id: 'order-1', shippingMethod: 'pickup' } as unknown as CustomerOrder;
    expect(component.fulfillmentMethodLabel).toBe('Warehouse Pickup');
    expect(component.isPickupOrder).toBe(true);

    component.order = { id: 'order-2', shipping_method: 'PICKUP' } as unknown as CustomerOrder;
    expect(component.fulfillmentMethodLabel).toBe('Warehouse Pickup');

    component.order = { id: 'order-3', shippingMethod: 'delivery' } as unknown as CustomerOrder;
    expect(component.fulfillmentMethodLabel).toBe('Company Delivery');
    expect(component.isPickupOrder).toBe(false);
  });

  it('should order Payment Confirmed BEFORE Awaiting Stock Allocation and Ready for Pickup when timestamps match', () => {
    const commonTimestamp = '2026-08-15T09:00:00.000Z';
    component.order = {
      id: 'order-batch',
      trackingId: 'PC-2026-BATCH',
      createdAt: '2026-08-15T08:00:00.000Z',
      statusHistory: [
        { status: 'for pickup', createdAt: commonTimestamp },
        { status: 'awaiting stock', createdAt: commonTimestamp },
      ],
      paymentApprovals: [
        {
          id: 501,
          status: 'approved',
          createdAt: '2026-08-15T08:30:00.000Z',
          updatedAt: commonTimestamp,
        },
      ],
    } as unknown as CustomerOrder;

    const titles = component.timelineEvents.map(e => e.title);
    const approvedIdx = titles.findIndex(t => t.includes('Payment Confirmed'));
    const stockIdx = titles.indexOf('Awaiting Stock Allocation');
    const pickupIdx = titles.indexOf('Ready for Store Pickup');

    expect(approvedIdx).toBeGreaterThan(-1);
    expect(stockIdx).toBeGreaterThan(-1);
    expect(pickupIdx).toBeGreaterThan(-1);

    expect(approvedIdx).toBeLessThan(stockIdx);
    expect(stockIdx).toBeLessThan(pickupIdx);
  });
});
