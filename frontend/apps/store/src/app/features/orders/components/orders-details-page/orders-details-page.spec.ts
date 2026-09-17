import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MessageService, ConfirmationService } from 'primeng/api';
import { OrdersApiService } from '../../services/orders-api.service';
import { CustomerOrder, CustomerOrderItem } from '@pentacore/models';
import { OrdersDetailsPage } from './orders-details-page';
import { HttpClientTestingModule } from '@angular/common/http/testing';

describe('OrdersDetailsPage', () => {
  let component: OrdersDetailsPage;
  let fixture: ComponentFixture<OrdersDetailsPage>;

  const mockActivatedRoute = {
    params: of({ order_id: '123' }),
    snapshot: {
      params: { order_id: '123' },
      queryParams: {},
    },
  };

  const mockRouter = {
    navigate: vi.fn(),
    events: of(),
  };

  const mockOrdersApiService = {
    getOrder: vi.fn().mockReturnValue(of({})),
    updateOrderStatus: vi.fn().mockReturnValue(of({})),
  };

  const mockMessageService = {
    add: vi.fn(),
  };

  const mockConfirmationService = {
    confirm: vi.fn(),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrdersDetailsPage, HttpClientTestingModule],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
        { provide: Router, useValue: mockRouter },
        { provide: OrdersApiService, useValue: mockOrdersApiService },
        { provide: MessageService, useValue: mockMessageService },
        { provide: ConfirmationService, useValue: mockConfirmationService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(OrdersDetailsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should format address with street, barangay, city, province, postal code', () => {
    const address = {
      street: '123 Mahogany St.',
      addressLine: 'Building A, Unit 4B',
      barangay: 'San Jose',
      cityMunicipality: 'Dasmarinas',
      province: 'Cavite',
      postalCode: '4114',
      country: { name: 'Philippines' },
    };

    const formatted = component.formatAddress(address);
    expect(formatted).toContain('123 Mahogany St.');
    expect(formatted).toContain('Building A, Unit 4B');
    expect(formatted).toContain('Brgy. San Jose');
    expect(formatted).toContain('Dasmarinas');
    expect(formatted).toContain('Cavite');
    expect(formatted).toContain('4114');
    expect(formatted).toContain('Philippines');
  });

  it('should return string as-is if address is already a string', () => {
    const str = 'Unit 401, Oak St., Cavite';
    expect(component.formatAddress(str)).toBe(str);
  });

  it('should return latestPaymentApprovalId and hasTransactionDetails if payment approvals exist', () => {
    component.order = {
      id: 'order-123',
      paymentApprovals: [{ id: 456, status: 'approved' }],
    } as unknown as CustomerOrder;

    expect(component.latestPaymentApprovalId).toBe('456');
    expect(component.hasTransactionDetails).toBe(true);
  });

  it('should navigate to transaction details page on onViewTransactionDetails', () => {
    component.order = {
      id: 'order-123',
      paymentApprovals: [{ id: 456, status: 'approved' }],
    } as unknown as CustomerOrder;

    component.onViewTransactionDetails();
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/account/transactions', '456']);
  });

  it('should navigate to order history page on onViewHistory', () => {
    component.order = {
      id: 'order-123',
    } as unknown as CustomerOrder;

    component.onViewHistory();
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/account/orders', 'order-123', 'transaction-history']);
  });

  it('should correctly determine isPickupOrder and fulfillmentMethodLabel', () => {
    component.order = { id: 'order-1', shippingMethod: 'pickup' } as unknown as CustomerOrder;
    expect(component.isPickupOrder).toBe(true);
    expect(component.fulfillmentMethodLabel).toBe('Warehouse Pickup');

    component.order = { id: 'order-2', shippingMethod: 'delivery' } as unknown as CustomerOrder;
    expect(component.isPickupOrder).toBe(false);
    expect(component.fulfillmentMethodLabel).toBe('Company Delivery');
  });

  it('should correctly calculate release progress and partial release status', () => {
    component.order = {
      id: 'order-10',
      status: 'for pickup',
      items: [
        { id: 1, quantity: 5, releasedQuantity: 3 },
        { id: 2, quantity: 5, releasedQuantity: 0 },
      ],
    } as unknown as CustomerOrder;

    expect(component.totalOrderedQuantity).toBe(10);
    expect(component.totalReleasedQuantity).toBe(3);
    expect(component.totalRemainingQuantity).toBe(7);
    expect(component.releasePercentage).toBe(30);
    expect(component.hasPartialRelease).toBe(true);
    expect(component.isFullyReleased).toBe(false);

    const item1 = component.order.items![0];
    const item2 = component.order.items![1];

    expect(component.getItemReleasedQty(item1)).toBe(3);
    expect(component.getItemRemainingQty(item1)).toBe(2);
    expect(component.isItemPartiallyReleased(item1)).toBe(true);
    expect(component.isItemFullyReleased(item1)).toBe(false);

    expect(component.getItemReleasedQty(item2)).toBe(0);
    expect(component.getItemRemainingQty(item2)).toBe(5);
    expect(component.isItemPartiallyReleased(item2)).toBe(false);
    expect(component.isItemUnreleased(item2)).toBe(true);
  });

  it('should detect when an order is fully released', () => {
    component.order = {
      id: 'order-11',
      status: 'completed',
      items: [
        { id: 1, quantity: 5, releasedQuantity: 5 },
        { id: 2, quantity: 2, releasedQuantity: 2 },
      ],
    } as unknown as CustomerOrder;

    expect(component.totalOrderedQuantity).toBe(7);
    expect(component.totalReleasedQuantity).toBe(7);
    expect(component.totalRemainingQuantity).toBe(0);
    expect(component.releasePercentage).toBe(100);
    expect(component.hasPartialRelease).toBe(false);
    expect(component.isFullyReleased).toBe(true);
  });

  it('should correctly calculate getItemTotalPrice', () => {
    const itemWithTotal = {
      id: 1,
      quantity: 3,
      unitPrice: '18.00',
      totalAmount: '54.00',
    } as unknown as CustomerOrderItem;
    expect(component.getItemTotalPrice(itemWithTotal)).toBe(54.0);

    const itemWithSubtotal = {
      id: 2,
      quantity: 3,
      unitPrice: '18.00',
      subtotal: '54.00',
    } as unknown as CustomerOrderItem;
    expect(component.getItemTotalPrice(itemWithSubtotal)).toBe(54.0);

    const itemCalculated = {
      id: 3,
      quantity: 3,
      unitPrice: '18.00',
    } as unknown as CustomerOrderItem;
    expect(component.getItemTotalPrice(itemCalculated)).toBe(54.0);
  });
});
