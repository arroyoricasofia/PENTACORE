import { ComponentFixture, TestBed } from '@angular/core/testing';

import { OrdersListPage } from './orders-list-page';
import { provideRouter } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { signal } from '@angular/core';
import { CustomerOrdersStore } from '../../../store/customer-orders.store';
import {
  CustomerOrder,
  CustomerOrderStatus,
  ORDER_STATUS_GROUPS,
  PaymentApprovalStatus,
  type User,
} from '@pentacore/models';
import { vi } from 'vitest';

describe('OrdersListPage', () => {
  let component: OrdersListPage;
  let fixture: ComponentFixture<OrdersListPage>;
  let mockStore: {
    orders: ReturnType<typeof signal>;
    loading: ReturnType<typeof signal>;
    error: ReturnType<typeof signal>;
    search: ReturnType<typeof signal>;
    status: ReturnType<typeof signal>;
    statusGroup: ReturnType<typeof signal>;
    page: ReturnType<typeof signal>;
    pageSize: ReturnType<typeof signal>;
    meta: ReturnType<typeof signal>;
    apiParams: ReturnType<typeof signal>;
    totalRecords: ReturnType<typeof signal>;
    currentPage: ReturnType<typeof signal>;
    lastPage: ReturnType<typeof signal>;
    load: ReturnType<typeof vi.fn>;
    setSearch: ReturnType<typeof vi.fn>;
    setStatus: ReturnType<typeof vi.fn>;
    setStatusGroup: ReturnType<typeof vi.fn>;
    setFrom: ReturnType<typeof vi.fn>;
    setTo: ReturnType<typeof vi.fn>;
    setPage: ReturnType<typeof vi.fn>;
    setAgentId: ReturnType<typeof vi.fn>;
    resetFilters: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    mockStore = {
      orders: signal([]),
      loading: signal(false),
      error: signal(null),
      search: signal(''),
      status: signal(null),
      statusGroup: signal('all'),
      page: signal(1),
      pageSize: signal(20),
      meta: signal(null),
      apiParams: signal({}),
      totalRecords: signal(0),
      currentPage: signal(1),
      lastPage: signal(1),
      load: vi.fn(),
      setSearch: vi.fn(),
      setStatus: vi.fn(),
      setStatusGroup: vi.fn(),
      setFrom: vi.fn(),
      setTo: vi.fn(),
      setPage: vi.fn(),
      setAgentId: vi.fn(),
      resetFilters: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [OrdersListPage],
      providers: [
        provideRouter([]),
        provideAnimationsAsync('noop'),
        { provide: CustomerOrdersStore, useValue: mockStore },
      ],
    })
      .overrideComponent(OrdersListPage, {
        set: {
          template: '<div></div>',
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(OrdersListPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should filter by status group when onStatusGroupChange is called', () => {
    component.onStatusGroupChange('payment');

    expect(component.selectedStatusGroup).toBe('payment');
    expect(component.selectedStatus).toBeNull();
    expect(mockStore.setStatusGroup).toHaveBeenCalledWith(
      'payment',
      ORDER_STATUS_GROUPS['payment'].statuses
    );
    expect(mockStore.load).toHaveBeenCalled();
  });

  it('should reset group filter when onStatusGroupChange is called with all', () => {
    component.onStatusGroupChange('all');

    expect(component.selectedStatusGroup).toBe('all');
    expect(mockStore.setStatusGroup).toHaveBeenCalledWith('all', null);
  });

  it('should set specific status and associate with parent group on onStatusChange', () => {
    component.onStatusChange(CustomerOrderStatus.PAYMENT_RESUBMISSION);

    expect(component.selectedStatus).toBe(CustomerOrderStatus.PAYMENT_RESUBMISSION);
    expect(component.selectedStatusGroup).toBe('payment');
    expect(mockStore.setStatus).toHaveBeenCalledWith(CustomerOrderStatus.PAYMENT_RESUBMISSION);
    expect(mockStore.load).toHaveBeenCalled();
  });

  it('should clear all filters on clearFilters', () => {
    component.selectedStatusGroup = 'payment';
    component.selectedStatus = CustomerOrderStatus.PENDING_PAYMENT;
    component.searchValue = 'ORD-001';
    component.onlyMyOrders = true;

    component.clearFilters();

    expect(component.selectedStatusGroup).toBe('all');
    expect(component.selectedStatus).toBeNull();
    expect(component.searchValue).toBe('');
    expect(component.onlyMyOrders).toBe(false);
    expect(mockStore.setStatusGroup).toHaveBeenCalledWith('all', null);
    expect(mockStore.setSearch).toHaveBeenCalledWith('');
    expect(mockStore.setAgentId).toHaveBeenCalledWith(null);
    expect(mockStore.load).toHaveBeenCalled();
  });

  it('should toggle onlyMyOrders and update store agentId', () => {
    vi.spyOn(component['authService'], 'currentUser').mockReturnValue({ id: 'agent-123' } as unknown as User);

    component.onMyOrdersChange(true);
    expect(component.onlyMyOrders).toBe(true);
    expect(mockStore.setAgentId).toHaveBeenCalledWith('agent-123');
    expect(mockStore.load).toHaveBeenCalled();

    component.toggleMyOrders();
    expect(component.onlyMyOrders).toBe(false);
    expect(mockStore.setAgentId).toHaveBeenCalledWith(null);
  });

  it('should recognize onlyMyOrders in hasActiveFilters', () => {
    expect(component.hasActiveFilters()).toBe(false);

    component.onlyMyOrders = true;
    expect(component.hasActiveFilters()).toBe(true);
  });

  it('should return contextual availableStatusOptions based on selectedStatusGroup', () => {
    component.selectedStatusGroup = 'returns';
    const returnOptions = component.availableStatusOptions;
    expect(returnOptions.length).toBe(ORDER_STATUS_GROUPS['returns'].statuses.length);
    expect(returnOptions.map(o => o.value)).toEqual(ORDER_STATUS_GROUPS['returns'].statuses);

    component.selectedStatusGroup = 'all';
    const allOptions = component.availableStatusOptions;
    expect(allOptions.length).toBe(Object.values(CustomerOrderStatus).length);
  });

  it('should correctly format getDisplayStatus for payment approval and order statuses', () => {
    const orderWithPendingApproval = {
      status: CustomerOrderStatus.PENDING_PAYMENT,
      paymentApprovals: [{ status: PaymentApprovalStatus.PENDING }],
    } as unknown as CustomerOrder;
    expect(component.getDisplayStatus(orderWithPendingApproval)).toBe('Payment Under Review');

    const orderWithResubmissionApproval = {
      status: CustomerOrderStatus.PENDING_PAYMENT,
      paymentApprovals: [{ status: PaymentApprovalStatus.FOR_RESUBMISSION }],
    } as unknown as CustomerOrder;
    expect(component.getDisplayStatus(orderWithResubmissionApproval)).toBe('Payment Resubmission');

    const orderWithPaymentResubmissionStatus = {
      status: CustomerOrderStatus.PAYMENT_RESUBMISSION,
    } as unknown as CustomerOrder;
    expect(component.getDisplayStatus(orderWithPaymentResubmissionStatus)).toBe('Payment Resubmission');

    const orderPendingPayment = {
      status: CustomerOrderStatus.PENDING_PAYMENT,
    } as unknown as CustomerOrder;
    expect(component.getDisplayStatus(orderPendingPayment)).toBe('Pending Payment');
  });

  it('should return correct severity for getStatusSeverity', () => {
    const resubmissionOrder = {
      status: CustomerOrderStatus.PAYMENT_RESUBMISSION,
    } as unknown as CustomerOrder;
    expect(component.getStatusSeverity(resubmissionOrder)).toBe('resubmission');

    const pendingReviewOrder = {
      status: CustomerOrderStatus.PENDING_PAYMENT,
      paymentApprovals: [{ status: PaymentApprovalStatus.PENDING }],
    } as unknown as CustomerOrder;
    expect(component.getStatusSeverity(pendingReviewOrder)).toBe('warn');

    const completedOrder = {
      status: CustomerOrderStatus.COMPLETED,
    } as unknown as CustomerOrder;
    expect(component.getStatusSeverity(completedOrder)).toBe('success');
  });
});

