import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';

import { ReleasingDetailsPage } from './releasing-details-page';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { ReleasingApiService } from '../../services/releasing-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { CustomerOrdersApiService } from '../../../orders/services/customer-orders-api';
import { ConfirmationService, Confirmation } from 'primeng/api';
import { CustomerOrder, CustomerOrderStatus, PermissionAction, User } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';

describe('ReleasingDetailsPage', () => {
  let component: ReleasingDetailsPage;
  let fixture: ComponentFixture<ReleasingDetailsPage>;

  const releasingApiMock = {
    getOrderReleases: () => of(null),
    addToQueue: () => of(undefined),
    cancelQueue: () => of(undefined),
    beginProcessing: () => of(undefined),
    downloadPdf: () => of(new Blob()),
    store: () => of(null),
  };

  const warehouseApiMock = {
    getAll: () => of([]),
    getMyWarehouses: () => of([]),
    getById: () => of({ warehouse: null, staff: [] }),
  };

  const customerOrdersApiMock = {
    update: vi.fn().mockReturnValue(of({ data: {} })),
  };

  beforeEach(async () => {
    // Mock ResizeObserver which is used by PrimeNG components
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (globalThis as any).ResizeObserver = class ResizeObserver {
      // eslint-disable-next-line @typescript-eslint/no-empty-function
      observe() {}
      // eslint-disable-next-line @typescript-eslint/no-empty-function
      unobserve() {}
      // eslint-disable-next-line @typescript-eslint/no-empty-function
      disconnect() {}
    };
    await TestBed.configureTestingModule({
      imports: [ReleasingDetailsPage],
      providers: [
        provideRouter([]),
        provideAnimationsAsync('noop'),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({}),
              queryParamMap: convertToParamMap({}),
              queryParams: {},
            },
          },
        },
        { provide: ReleasingApiService, useValue: releasingApiMock },
        { provide: WarehouseApiService, useValue: warehouseApiMock },
        { provide: CustomerOrdersApiService, useValue: customerOrdersApiMock },
        ConfirmationService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ReleasingDetailsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should enable canMarkDelivered when order is IN_TRANSIT and user has RELEASING_MANAGE permission', () => {
    const authService = TestBed.inject(AuthService);
    vi.spyOn(authService, 'hasPermission').mockImplementation(p => p === PermissionAction.RELEASING_MANAGE);
    component.order = { id: 'order-123', status: CustomerOrderStatus.IN_TRANSIT } as unknown as CustomerOrder;

    expect(component.canMarkDelivered).toBe(true);

    component.order = { id: 'order-123', status: CustomerOrderStatus.FOR_DELIVERY } as unknown as CustomerOrder;
    expect(component.canMarkDelivered).toBe(false);
  });

  it('should call customerOrdersApi.update with DELIVERED on confirm delivery', () => {
    component.order = { id: 'order-123', trackingId: 'PC-2026-001', status: CustomerOrderStatus.IN_TRANSIT } as unknown as CustomerOrder;
    const confirmationService = TestBed.inject(ConfirmationService);
    vi.spyOn(confirmationService, 'confirm').mockImplementation((c: Confirmation) => {
      if (c.accept) (c.accept as () => void)();
      return confirmationService;
    });

    component.onMarkDelivered();
    expect(customerOrdersApiMock.update).toHaveBeenCalledWith('order-123', { status: CustomerOrderStatus.DELIVERED });
  });

  it('should return normalized role label for staff', () => {
    expect(component.getStaffRoleLabel(null)).toBeNull();
    expect(component.getStaffRoleLabel({} as unknown as User)).toBeNull();
    expect(
      component.getStaffRoleLabel({
        roles: [{ roleName: 'Warehouse Supervisor' }],
      } as unknown as User)
    ).toBe('warehouse supervisor');
    expect(
      component.getStaffRoleLabel({
        role: { roleName: 'Lead Checker' },
      } as unknown as User)
    ).toBe('lead checker');
    expect(
      component.getStaffRoleLabel({
        accessContext: { roles: ['Operations Supervisor'] },
      } as unknown as User)
    ).toBe('operations supervisor');
  });
});
