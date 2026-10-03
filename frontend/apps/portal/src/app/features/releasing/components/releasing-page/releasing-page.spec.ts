import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { of } from 'rxjs';

import { ReleasingPage, ReleasingOrderListItem, ReleasingQueueListItem } from './releasing-page';
import { ReleasingApiService } from '../../services/releasing-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { CustomerOrdersApiService } from '../../../orders/services/customer-orders-api';

import {
  CustomerOrder,
  CustomerOrderReleaseStatus,
  CustomerOrderStatus,
  WarehouseReleaseQueueDto,
  WarehouseReleaseQueueStatus,
} from '@pentacore/models';
import { vi } from 'vitest';

describe('ReleasingPage', () => {
  let component: ReleasingPage;
  let fixture: ComponentFixture<ReleasingPage>;

  const releasingApiMock = {
    getAll: () =>
      of({
        releasing: [],
        meta: {
          total: 0,
          currentPage: 1,
          perPage: 5,
          lastPage: 1,
          firstPage: 1,
          firstPageUrl: '',
          lastPageUrl: '',
          nextPageUrl: null,
          previousPageUrl: null,
        },
      }),
    getQueue: () => of([]),
    getQueueStream: () => of([]),
  };

  const warehouseApiMock = {
    getAll: () => of([]),
    getMyWarehouses: () => of([]),
    getById: () => of({ warehouse: null, staff: [] }),
  };

  const customerOrdersApiMock = {
    update: vi.fn().mockReturnValue(of({})),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReleasingPage],
      providers: [
        provideRouter([]),
        provideAnimationsAsync('noop'),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParams: {},
              queryParamMap: convertToParamMap({}),
            },
          },
        },
        { provide: ReleasingApiService, useValue: releasingApiMock },
        { provide: WarehouseApiService, useValue: warehouseApiMock },
        { provide: CustomerOrdersApiService, useValue: customerOrdersApiMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ReleasingPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should return status-in-transit and dot-orange for IN_TRANSIT status', () => {
    expect(component.getStatusClass('in transit')).toBe('status-in-transit');
    expect(component.getDotClass('in transit')).toBe('dot-orange');
  });

  it('should return the latest non-cancelled release completion time', () => {
    const order = {
      releaseForms: [
        {
          status: CustomerOrderReleaseStatus.COMPLETED,
          createdAt: '2026-09-25T10:00:00.000Z',
        },
        {
          status: CustomerOrderReleaseStatus.CANCELLED,
          createdAt: '2026-09-26T12:00:00.000Z',
        },
        {
          status: CustomerOrderReleaseStatus.PARTIALLY_COMPLETED,
          createdAt: '2026-09-26T09:00:00.000Z',
        },
      ],
    } as unknown as CustomerOrder;

    expect(component.getCompletedReleaseDate(order)).toBe('2026-09-26T09:00:00.000Z');
  });

  describe('canAddToQueueForOrder', () => {
    const validOrder = {
      trackingIdNumber: 101,
      status: CustomerOrderStatus.FOR_PICKUP,
      warehouseId: 'wh-1',
    } as unknown as CustomerOrder;

    it('should return false if selectedWarehouseId is null', () => {
      component.selectedWarehouseId = null;
      component.loading = false;
      component.queueLoading = false;
      expect(component.canAddToQueueForOrder(validOrder)).toBe(false);
    });

    it('should return false if loading is true', () => {
      component.selectedWarehouseId = 'wh-1';
      component.loading = true;
      component.queueLoading = false;
      expect(component.canAddToQueueForOrder(validOrder)).toBe(false);
    });

    it('should return false if queueLoading is true', () => {
      component.selectedWarehouseId = 'wh-1';
      component.loading = false;
      component.queueLoading = true;
      expect(component.canAddToQueueForOrder(validOrder)).toBe(false);
    });

    it('should return false if order warehouseId does not match selectedWarehouseId', () => {
      component.selectedWarehouseId = 'wh-2';
      component.loading = false;
      component.queueLoading = false;
      expect(component.canAddToQueueForOrder(validOrder)).toBe(false);
    });

    it('should return false if order is already queued', () => {
      component.selectedWarehouseId = 'wh-1';
      component.loading = false;
      component.queueLoading = false;
      component.queue = [
        {
          id: 1,
          customerOrderTrackingId: 101,
          warehouseId: 'wh-1',
          status: WarehouseReleaseQueueStatus.WAITING,
        } as unknown as WarehouseReleaseQueueDto,
      ];
      expect(component.canAddToQueueForOrder(validOrder)).toBe(false);
    });

    it('should return true if warehouse matches, order is eligible, and neither loading nor queued', () => {
      component.selectedWarehouseId = 'wh-1';
      component.loading = false;
      component.queueLoading = false;
      component.queue = [];
      expect(component.canAddToQueueForOrder(validOrder)).toBe(true);
    });

    it('should return false if order items are already fully released', () => {
      component.selectedWarehouseId = 'wh-1';
      component.loading = false;
      component.queueLoading = false;
      component.queue = [];
      const fullyReleasedOrder = {
        trackingIdNumber: 102,
        status: CustomerOrderStatus.FOR_DELIVERY,
        warehouseId: 'wh-1',
        items: [
          { quantity: 5, releasedQuantity: 5 },
        ],
      } as unknown as CustomerOrder;
      expect(component.canAddToQueueForOrder(fullyReleasedOrder)).toBe(false);
      expect(component.isFullyReleased(fullyReleasedOrder)).toBe(true);
      expect(component.isReadyForRedispatch(fullyReleasedOrder)).toBe(true);
      expect(component.canRedispatchOrder(fullyReleasedOrder)).toBe(true);

      component.selectedWarehouseId = null;
      expect(component.canRedispatchOrder(fullyReleasedOrder)).toBe(false);

      component.selectedWarehouseId = 'wh-2';
      expect(component.canRedispatchOrder(fullyReleasedOrder)).toBe(false);
    });

    it('should return false for transfer orders in canAddToQueueForOrder', () => {
      const transferOrder = {
        id: 'to-uuid-1',
        name: 'TO-20260916-193000',
        orderType: 'transfer',
        status: CustomerOrderStatus.FOR_DELIVERY,
        warehouseId: 'wh-1',
      } as unknown as CustomerOrder;
      expect(component.canAddToQueueForOrder(transferOrder)).toBe(false);
    });

    it('should correctly format order IDs for transfers and customer orders', () => {
      const toOrder = {
        orderType: 'transfer',
        name: 'TO-20260916-193000',
      } as unknown as ReleasingOrderListItem;
      expect(component.getFormattedOrderId(toOrder)).toBe('TO-20260916-193000');

      const toOrderWithId = {
        orderType: 'transfer',
        id: '12',
      } as unknown as ReleasingOrderListItem;
      expect(component.getFormattedOrderId(toOrderWithId)).toBe('TO-12');

      const custOrderWithTracking = {
        trackingId: 'ORD-000042',
      } as unknown as ReleasingOrderListItem;
      expect(component.getFormattedOrderId(custOrderWithTracking)).toBe('ORD-000042');

      const custOrderNumeric = {
        trackingIdNumber: 42,
      } as unknown as ReleasingOrderListItem;
      expect(component.getFormattedOrderId(custOrderNumeric)).toBe('ORD-000042');

      expect(
        component.getFormattedQueueOrderId({ customerOrderTrackingId: 42 } as unknown as ReleasingQueueListItem)
      ).toBe('ORD-000042');
      expect(
        component.getFormattedQueueOrderId({ customerOrderTrackingId: 'ORD-000042' } as unknown as ReleasingQueueListItem)
      ).toBe('ORD-000042');
      expect(
        component.getFormattedQueueOrderId({ customerOrderTrackingId: 'TO-20260916-193000' } as unknown as ReleasingQueueListItem)
      ).toBe('TO-20260916-193000');
    });
  });

  it('should reset orders, totalRecords, and currentPage on onWarehouseChange', () => {
    component.allOrders = [{ trackingIdNumber: 101 } as unknown as CustomerOrder];
    component.totalRecords = 10;
    component.currentPage = 3;
    component.selectedWarehouseId = 'wh-1';

    component.onWarehouseChange();

    expect(component.allOrders.length).toBe(0);
    expect(component.totalRecords).toBe(0);
    expect(component.currentPage).toBe(1);
  });
});
