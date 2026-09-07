import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { of } from 'rxjs';

import { ReleasingPage } from './releasing-page';
import { ReleasingApiService } from '../../services/releasing-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';

import { CustomerOrder, CustomerOrderStatus, WarehouseReleaseQueueDto, WarehouseReleaseQueueStatus } from '@pentacore/models';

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
