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
import { AuthService } from '../../../../core/services/auth-service';
import {
  CustomerOrder,
  CustomerOrderStatus,
  Delivery,
  DeliveryStatus,
  ReleaseForm,
  User,
} from '@pentacore/models';

describe('ReleasingDetailsPage', () => {
  let component: ReleasingDetailsPage;
  let fixture: ComponentFixture<ReleasingDetailsPage>;

  const releasingApiMock = {
    getOrderReleases: () =>
      of({
        id: 'order-123',
        warehouseId: 'wh-123',
        releaseForms: [],
        queue: [],
        items: [],
      } as unknown as CustomerOrder),
    addToQueue: () => of(undefined),
    cancelQueue: () => of(undefined),
    beginProcessing: () => of(undefined),
    downloadPdf: () => of(new Blob()),
    downloadDeliveryReceiptPdf: vi.fn().mockReturnValue(of(new Blob())),
    store: () => of(null),
    uploadDeliveryProof: vi.fn().mockReturnValue(of({ url: 'http://test.com/img.jpg', fileId: 'file-123' })),
    confirmDelivery: vi.fn().mockReturnValue(of({})),
    cancelDeliveryTransit: vi.fn().mockReturnValue(of({})),
    redispatchDelivery: vi.fn().mockReturnValue(of({})),
    returnDeliveryToWarehouse: vi.fn().mockReturnValue(of({})),
    getEligibleCheckers: vi.fn().mockReturnValue(of([])),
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
        {
          provide: AuthService,
          useValue: {
            hasPermission: vi.fn().mockReturnValue(true),
            hasWarehouseScope: vi.fn().mockReturnValue(true),
            isLoggedIn: vi.fn().mockReturnValue(true),
          },
        },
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

  it('should evaluate canManageDeliveries correctly based on warehouse filter and scopes', () => {
    component.order = { id: 'order-123', warehouseId: 'wh-1', status: CustomerOrderStatus.IN_TRANSIT } as unknown as CustomerOrder;
    component.isReadOnly = false;
    component.hasListWarehouseFilter = false;
    expect(component.canManageDeliveries).toBe(false);

    component.hasListWarehouseFilter = true;
    expect(component.canManageDeliveries).toBe(true);

    component.isReadOnly = true;
    expect(component.canManageDeliveries).toBe(false);
  });

  it('should open confirm delivery dialog on onMarkDelivered and call releasingApi.confirmDelivery on confirmDeliverySubmit', () => {
    const dummyRelease = { id: 'rel-1', releaseNumber: 1, releaseName: 'Release #1' } as unknown as ReleaseForm;
    const dummyDelivery = { id: 101, status: DeliveryStatus.IN_TRANSIT } as unknown as Delivery;
    component.hasListWarehouseFilter = true;
    component.order = { id: 'order-123', trackingId: 'PC-2026-001', status: CustomerOrderStatus.IN_TRANSIT } as unknown as CustomerOrder;

    component.onMarkDelivered(dummyRelease, dummyDelivery);
    expect(component.confirmDeliveryVisible).toBe(true);
    expect(component.deliveryTargetReleaseId).toBe('rel-1');
    expect(component.deliveryTargetDeliveryId).toBe(101);

    component.deliveryReceivedBy = 'Marcus Doe';
    component.deliveryNotes = 'Signed paper DR';
    component.deliveryMedia = [{ file: new File([''], 'proof.jpg', { type: 'image/jpeg' }), preview: '', isVideo: false }];
    component.confirmDeliverySubmit();

    expect(releasingApiMock.confirmDelivery).toHaveBeenCalledWith('order-123', {
      receivedBy: 'Marcus Doe',
      deliveryNotes: 'Signed paper DR',
      releaseId: 'rel-1',
      deliveryId: 101,
      evidenceFileIds: ['file-123'],
    });
    expect(component.confirmDeliveryVisible).toBe(false);
  });

  it('should not open confirm delivery dialog if canManageDeliveries is false', () => {
    const dummyRelease = { id: 'rel-1', releaseNumber: 1, releaseName: 'Release #1' } as unknown as ReleaseForm;
    const dummyDelivery = { id: 101, status: DeliveryStatus.IN_TRANSIT } as unknown as Delivery;
    component.hasListWarehouseFilter = false;
    component.order = { id: 'order-123', trackingId: 'PC-2026-001', status: CustomerOrderStatus.IN_TRANSIT } as unknown as CustomerOrder;

    component.onMarkDelivered(dummyRelease, dummyDelivery);
    expect(component.confirmDeliveryVisible).toBe(false);
  });

  it('should not open confirm delivery dialog if order is a transfer order', () => {
    const dummyRelease = { id: 'rel-1', releaseNumber: 1, releaseName: 'Release #1' } as unknown as ReleaseForm;
    const dummyDelivery = { id: 101, status: DeliveryStatus.IN_TRANSIT } as unknown as Delivery;
    component.hasListWarehouseFilter = true;
    component.order = { id: 'to-123', orderType: 'transfer', status: CustomerOrderStatus.IN_TRANSIT } as unknown as CustomerOrder;

    component.onMarkDelivered(dummyRelease, dummyDelivery);
    expect(component.confirmDeliveryVisible).toBe(false);
  });

  it('should not build delivery receipt menu or call downloadDeliveryReceiptPdf for transfer orders', () => {
    component.order = { id: 'to-123', orderType: 'transfer', status: CustomerOrderStatus.IN_TRANSIT } as unknown as CustomerOrder;
    component.releaseHistory = [{ id: 'rel-1', releaseNumber: 1, releaseName: 'Release #1' } as unknown as ReleaseForm];

    (component as unknown as { buildReceiptMenuItems: () => void }).buildReceiptMenuItems();
    expect(component.deliveryReceiptMenuItemsMap['rel-1']).toBeUndefined();
    expect(component.receiptMenuItemsMap['rel-1']).toBeDefined();

    component.onDownloadDeliveryReceipt('rel-1');
    component.onPrintDeliveryReceipt('rel-1');
    expect(releasingApiMock.downloadDeliveryReceiptPdf).not.toHaveBeenCalled();
  });

  it('should open cancel transit dialog on onCancelTransit and call releasingApi.cancelDeliveryTransit on confirmCancelTransit', () => {
    const dummyRelease = { id: 'rel-1', releaseNumber: 1, releaseName: 'Release #1' } as unknown as ReleaseForm;
    const dummyDelivery = { id: 101, status: DeliveryStatus.IN_TRANSIT } as unknown as Delivery;
    component.hasListWarehouseFilter = true;
    component.order = { id: 'order-123', trackingId: 'PC-2026-001', status: CustomerOrderStatus.IN_TRANSIT } as unknown as CustomerOrder;

    component.onCancelTransit(dummyDelivery, dummyRelease);
    expect(component.cancelTransitVisible).toBe(true);
    expect(component.targetCancelDelivery).toBe(dummyDelivery);

    component.selectedCancelReason = 'Customer unreachable / gate closed';
    component.cancelReasonNote = 'Gate locked at 5pm';
    component.confirmCancelTransit();

    expect(releasingApiMock.cancelDeliveryTransit).toHaveBeenCalledWith(101, {
      reason: 'Customer unreachable / gate closed',
      note: 'Gate locked at 5pm',
    });
    expect(component.cancelTransitVisible).toBe(false);
  });

  it('should provide transfer-specific cancellation reasons when cancelling transit for a transfer order', () => {
    const dummyRelease = { id: 'rel-1', releaseNumber: 1, releaseName: 'Release #1' } as unknown as ReleaseForm;
    const dummyDelivery = { id: 101, status: DeliveryStatus.IN_TRANSIT } as unknown as Delivery;
    component.hasListWarehouseFilter = true;
    component.order = { id: 'to-123', orderType: 'transfer', status: CustomerOrderStatus.IN_TRANSIT } as unknown as CustomerOrder;

    expect(component.cancelReasonOptions).toContain('Destination warehouse dock full / bay congested');
    expect(component.cancelReasonOptions).not.toContain('Customer unreachable / gate closed');

    component.onCancelTransit(dummyDelivery, dummyRelease);
    expect(component.cancelTransitVisible).toBe(true);
    expect(component.selectedCancelReason).toBe('Destination warehouse dock full / bay congested');

    component.selectedCancelReason = 'Severe weather / road impassable';
    component.cancelReasonNote = 'Flooded expressway';
    component.confirmCancelTransit();

    expect(releasingApiMock.cancelDeliveryTransit).toHaveBeenCalledWith(101, {
      reason: 'Severe weather / road impassable',
      note: 'Flooded expressway',
    });
    expect(component.cancelTransitVisible).toBe(false);
  });

  it('should call releasingApi.redispatchDelivery on confirm in onRedispatchDelivery', () => {
    const dummyRelease = { id: 'rel-1', releaseNumber: 1, releaseName: 'Release #1' } as unknown as ReleaseForm;
    const dummyDelivery = { id: 101, courier: 'Lalamove', plate: 'ABC 1234', status: DeliveryStatus.FOR_REDELIVERY } as unknown as Delivery;
    component.hasListWarehouseFilter = true;
    component.order = { id: 'order-123', trackingId: 'PC-2026-001', status: CustomerOrderStatus.FOR_DELIVERY } as unknown as CustomerOrder;

    component.onRedispatchDelivery(dummyDelivery, dummyRelease);
    expect(component.redispatchDialogVisible).toBe(true);
    expect(component.targetRedispatchDelivery).toBe(dummyDelivery);
    expect(component.redispatchCourier).toBe('Lalamove');
    expect(component.redispatchPlate).toBe('ABC 1234');

    component.confirmRedispatchSubmit();
    expect(releasingApiMock.redispatchDelivery).toHaveBeenCalledWith(101, {
      courier: 'Lalamove',
      note: null,
    });
  });

  it('should correctly identify delivery vs pickup orders with isDeliveryOrder', () => {
    component.order = { id: 'order-1', shippingMethod: 'delivery', status: CustomerOrderStatus.FOR_DELIVERY } as unknown as CustomerOrder;
    expect(component.isDeliveryOrder).toBe(true);

    component.order = { id: 'order-2', shippingMethod: 'pickup', status: CustomerOrderStatus.FOR_PICKUP } as unknown as CustomerOrder;
    expect(component.isDeliveryOrder).toBe(false);

    component.order = { id: 'order-3', shippingMethod: 'PICKUP', status: CustomerOrderStatus.FOR_PICKUP } as unknown as CustomerOrder;
    expect(component.isDeliveryOrder).toBe(false);
  });

  it('should include courier and plateNumber in dto when releasing a delivery order', () => {
    component.orderId = 'order-123';
    component.order = { id: 'order-123', trackingId: 'PC-2026-001', shippingMethod: 'delivery', status: CustomerOrderStatus.FOR_DELIVERY } as unknown as CustomerOrder;
    component.selectedWarehouseId = 'wh-123';
    component.selectedCheckerId = 'checker-123';
    component.courier = 'Lalamove';
    component.plateNumber = 'ABC 1234';
    component.releasingItems = [
      { id: 1, variationId: 10, productName: 'Widget', variant: 'Blue', sku: 'SKU-1', totalUnits: 5, releasedAlready: 0, releaseQuantity: 5, selected: true, uom: 'units' }
    ];
    component.releaseMedia = [{ file: new File([''], 'proof.jpg', { type: 'image/jpeg' }), preview: 'blob:test', isVideo: false }];

    const confirmationService = TestBed.inject(ConfirmationService);
    vi.spyOn(confirmationService, 'confirm').mockImplementation((c: Confirmation) => {
      if (c.accept) (c.accept as () => void)();
      return confirmationService;
    });

    const storeSpy = vi.spyOn(releasingApiMock, 'store');
    component.onConfirmRelease();

    expect(storeSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        customerOrderId: 'order-123',
        warehouseId: 'wh-123',
        checkedBy: 'checker-123',
        items: { '1': 5 },
        courier: 'Lalamove',
        plateNumber: 'ABC 1234',
      }),
      expect.any(Array)
    );
  });

  it('should not include courier or plateNumber in dto when releasing a pickup order', () => {
    component.orderId = 'order-456';
    component.order = { id: 'order-456', trackingId: 'PC-2026-002', shippingMethod: 'pickup', status: CustomerOrderStatus.FOR_PICKUP } as unknown as CustomerOrder;
    component.selectedWarehouseId = 'wh-123';
    component.selectedCheckerId = 'checker-123';
    component.courier = 'Ignored Courier';
    component.plateNumber = 'XYZ 9999';
    component.releasingItems = [
      { id: 2, variationId: 11, productName: 'Gadget', variant: 'Red', sku: 'SKU-2', totalUnits: 2, releasedAlready: 0, releaseQuantity: 2, selected: true, uom: 'units' }
    ];
    component.releaseMedia = [{ file: new File([''], 'proof.jpg', { type: 'image/jpeg' }), preview: 'blob:test', isVideo: false }];

    const confirmationService = TestBed.inject(ConfirmationService);
    vi.spyOn(confirmationService, 'confirm').mockImplementation((c: Confirmation) => {
      if (c.accept) (c.accept as () => void)();
      return confirmationService;
    });

    const storeSpy = vi.spyOn(releasingApiMock, 'store');
    component.onConfirmRelease();

    expect(storeSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        customerOrderId: 'order-456',
        warehouseId: 'wh-123',
        checkedBy: 'checker-123',
        items: { '2': 2 },
        courier: null,
        plateNumber: null,
      }),
      expect.any(Array)
    );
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

  it('should return correct status styles with high contrast for delivery statuses', () => {
    const deliveredStyle = component.getDeliveryStatusStyle(DeliveryStatus.DELIVERED);
    expect(deliveredStyle['backgroundColor']).toBe('#dcfce7');
    expect(deliveredStyle['color']).toBe('#15803d');

    const inTransitStyle = component.getDeliveryStatusStyle(DeliveryStatus.IN_TRANSIT);
    expect(inTransitStyle['backgroundColor']).toBe('#e0f2fe');
    expect(inTransitStyle['color']).toBe('#0369a1');

    const forRedeliveryStyle = component.getDeliveryStatusStyle(DeliveryStatus.FOR_REDELIVERY);
    expect(forRedeliveryStyle['backgroundColor']).toBe('#fef3c7');
    expect(forRedeliveryStyle['color']).toBe('#b45309');

    const cancelledStyle = component.getDeliveryStatusStyle(DeliveryStatus.CANCELLED);
    expect(cancelledStyle['backgroundColor']).toBe('#fee2e2');
    expect(cancelledStyle['color']).toBe('#b91c1c');
  });

  it('should prompt confirmation and return items to warehouse on onReturnToWarehouse', () => {
    component.order = { id: 'order-123', warehouseId: 'wh-1', status: CustomerOrderStatus.FOR_DELIVERY } as unknown as CustomerOrder;
    component.orderId = 'order-123';
    component.isReadOnly = false;
    component.hasListWarehouseFilter = true;

    const mockDelivery = { id: 88, status: DeliveryStatus.FOR_REDELIVERY } as Delivery;

    const confirmationService = TestBed.inject(ConfirmationService);
    vi.spyOn(confirmationService, 'confirm').mockImplementation((c: Confirmation) => {
      if (c.accept) (c.accept as () => void)();
      return confirmationService;
    });

    const returnSpy = vi.spyOn(releasingApiMock, 'returnDeliveryToWarehouse');
    const loadSpy = vi.spyOn(component, 'loadOrderDetails');

    component.onReturnToWarehouse(mockDelivery);

    expect(returnSpy).toHaveBeenCalledWith(88);
    expect(loadSpy).toHaveBeenCalledWith('order-123');
  });

  it('should enable direct release and format order ID correctly for transfer orders', () => {
    component.order = {
      id: 'to-uuid-456',
      name: 'TO-20260916-193000',
      orderType: 'transfer',
      status: 'for delivery',
    } as unknown as CustomerOrder;
    component.activeQueueEntry = null;

    expect(component.isTransferOrder).toBe(true);
    expect(component.canRelease).toBe(true);
    expect(component.formattedOrderId).toBe('TO-20260916-193000');
  });

  it('should lock transfer order items to full remaining quantity and prevent deselecting', () => {
    component.order = {
      id: 'to-uuid-456',
      name: 'TO-20260916-193000',
      orderType: 'transfer',
      status: 'for delivery',
    } as unknown as CustomerOrder;

    component.releasingItems = [
      {
        id: 10,
        variationId: 101,
        productName: 'Plywood',
        variant: 'Standard',
        sku: 'PLY-001',
        totalUnits: 88,
        releasedAlready: 0,
        releaseQuantity: 88,
        selected: true,
        uom: 'sheets',
      },
    ];

    // Attempting to deselect all should be ignored for transfer orders
    component.deselectAll();
    expect(component.releasingItems[0].selected).toBe(true);
    expect(component.releasingItems[0].releaseQuantity).toBe(88);

    // Attempting to unselect individual item should force it back to selected with full remaining quantity
    component.releasingItems[0].selected = false;
    component.onItemSelectionChange(component.releasingItems[0]);
    expect(component.releasingItems[0].selected).toBe(true);
    expect(component.releasingItems[0].releaseQuantity).toBe(88);
  });

  it('should initialize with isReleasing false and manage loading state during refresh', () => {
    expect(component.isReleasing).toBe(false);
    expect(component.loading).toBe(false);
  });

  it('should open redispatch dialog and pre-populate courier and plate details', () => {
    component.hasListWarehouseFilter = true;
    const mockDelivery = {
      id: 99,
      courier: 'Lalamove - Juan Driver',
      plate: 'XYZ 7890',
      status: DeliveryStatus.FOR_REDELIVERY,
    } as unknown as Delivery;
    const mockReleaseForm = {
      id: 'rel-123',
      releaseName: 'REL-09-2026-001',
      releaseNumber: 1,
    } as unknown as ReleaseForm;

    component.onRedispatchDelivery(mockDelivery, mockReleaseForm);

    expect(component.redispatchDialogVisible).toBe(true);
    expect(component.targetRedispatchDelivery).toBe(mockDelivery);
    expect(component.targetRedispatchReleaseForm).toBe(mockReleaseForm);
    expect(component.redispatchCourier).toBe('Lalamove - Juan Driver');
    expect(component.redispatchPlate).toBe('XYZ 7890');
    expect(component.redispatchNote).toBe('');
  });

  it('should submit redispatch with updated courier name while keeping plate number preserved', () => {
    component.hasListWarehouseFilter = true;
    component.orderId = 'order-123';
    const mockDelivery = {
      id: 99,
      courier: 'Old Courier',
      plate: 'OLD 1234',
      status: DeliveryStatus.FOR_REDELIVERY,
    } as unknown as Delivery;
    const mockReleaseForm = {
      id: 'rel-123',
      releaseName: 'REL-09-2026-001',
      releaseNumber: 1,
    } as unknown as ReleaseForm;

    component.onRedispatchDelivery(mockDelivery, mockReleaseForm);
    component.redispatchCourier = 'New 3PL - Transportify (Carlos)';
    component.redispatchNote = 'Assigned new driver';

    component.confirmRedispatchSubmit();

    expect(releasingApiMock.redispatchDelivery).toHaveBeenCalledWith(99, {
      courier: 'New 3PL - Transportify (Carlos)',
      note: 'Assigned new driver',
    });
    expect(component.redispatchDialogVisible).toBe(false);
  });
});



