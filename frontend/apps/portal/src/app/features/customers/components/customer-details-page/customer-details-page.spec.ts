import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CustomerDetailsPage, EditableCustomerProductDiscountRow } from './customer-details-page';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { of } from 'rxjs';
import { signal } from '@angular/core';
import { vi } from 'vitest';
import { CustomersApiService } from '../../services/customers-api';
import { CustomerOrdersApiService } from '../../../orders/services/customer-orders-api';
import { CustomerDiscountsApiService } from '../../services/customer-discounts-api';
import { CustomerNotesApiService } from '../../services/customer-notes-api';
import { CustomerProductDiscountsApiService } from '../../services/customer-product-discounts-api';
import { CategoriesApiService } from '../../../categories/services/categories-api';
import { AuthService } from '../../../../core/services/auth-service';
import { CustomerOrder, CustomerOrderStatus, CustomerProductDiscountStatus, PermissionAction, User, UserType } from '@pentacore/models';
import { TableLazyLoadEvent } from 'primeng/table';

describe('CustomerDetailsPage', () => {
  let component: CustomerDetailsPage;
  let fixture: ComponentFixture<CustomerDetailsPage>;
  let customersApiMock: { get: ReturnType<typeof vi.fn> };
  let ordersApiMock: { getAll: ReturnType<typeof vi.fn> };
  let productDiscountsApiMock: {
    getDiscounts: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    approve: ReturnType<typeof vi.fn>;
    reject: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };
  let authServiceMock: {
    currentUser: ReturnType<typeof signal>;
    hasPermission: ReturnType<typeof vi.fn>;
  };

  const mockUser: User = {
    id: 'cust-123',
    firstName: 'Jane',
    lastName: 'Doe',
    name: 'Jane Doe',
    email: 'jane@example.com',
    userType: UserType.CUSTOMER,
    isInactive: false,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    customerProfile: {
      id: 1,
      userId: 'cust-123',
      discount: 5,
      note: 'VIP customer',
      walletBalance: 0,
      xenditCustomerId: null,
      companyName: null,
      defaultDeliveryMethod: null,
      defaultPaymentMethod: null,
      defaultShippingAddressId: null,
      defaultBillingAddressId: null,
      shippingAddress: null,
      billingAddress: null,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
    isEmailVerified: true,
    emailVerifiedAt: null,
    normalizedUsername: 'jane@example.com',
    contactNo: null,
    warehouseScope: null,
    isActive: true,
    isTwoFactorEnabled: false,
    lastLoginAt: null,
    roles: [],
    customerSocials: [],
  };

  const mockOrders: CustomerOrder[] = [
    {
      id: 'ord-001',
      trackingIdNumber: 1,
      trackingId: 'ORD-000001',
      status: CustomerOrderStatus.COMPLETED,
      warehouseId: 'wh-1',
      totalAmount: '1250.00',
      createdAt: '2026-02-01T00:00:00Z',
      updatedAt: '2026-02-01T00:00:00Z',
      statusHistory: [
        {
          status: CustomerOrderStatus.COMPLETED,
          createdAt: '2026-02-01T00:00:00Z',
        },
      ],
      customerPhone: null,
      customerEmail: null,
      shippingAddress: null,
      shippingMethod: null,
      couponCode: null,
      customerCouponId: null,
      items: [],
      warehouse: null,
      customer: null,
      releaseForms: [],
      queue: [],
    },
  ];

  beforeEach(async () => {
    customersApiMock = {
      get: vi.fn().mockReturnValue(of({ data: mockUser })),
    };

    ordersApiMock = {
      getAll: vi.fn().mockReturnValue(
        of({
          data: mockOrders,
          meta: {
            total: 1,
            perPage: 10,
            currentPage: 1,
            lastPage: 1,
            firstPage: 1,
          },
        })
      ),
    };

    const discountsApiMock = {
      update: vi.fn().mockReturnValue(of({})),
    };

    const notesApiMock = {
      update: vi.fn().mockReturnValue(of({})),
      delete: vi.fn().mockReturnValue(of({})),
    };

    productDiscountsApiMock = {
      getDiscounts: vi.fn().mockReturnValue(of({ discounts: [], meta: { total: 0 } })),
      create: vi.fn().mockReturnValue(of({})),
      update: vi.fn().mockReturnValue(of({})),
      approve: vi.fn().mockReturnValue(of({})),
      reject: vi.fn().mockReturnValue(of({})),
      delete: vi.fn().mockReturnValue(of({})),
    };

    const categoriesApiMock = {
      getAll: vi.fn().mockReturnValue(of([])),
      getSubCategories: vi.fn().mockReturnValue(of([])),
    };

    authServiceMock = {
      currentUser: signal(null),
      hasPermission: vi.fn().mockReturnValue(true),
    };

    await TestBed.configureTestingModule({
      imports: [CustomerDetailsPage],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ id: 'cust-123', customer_id: 'cust-123' }),
            },
          },
        },
        provideAnimationsAsync('noop'),
        { provide: CustomersApiService, useValue: customersApiMock },
        { provide: CustomerOrdersApiService, useValue: ordersApiMock },
        { provide: CustomerDiscountsApiService, useValue: discountsApiMock },
        { provide: CustomerNotesApiService, useValue: notesApiMock },
        { provide: CustomerProductDiscountsApiService, useValue: productDiscountsApiMock },
        { provide: CategoriesApiService, useValue: categoriesApiMock },
        { provide: AuthService, useValue: authServiceMock },
      ],
    })
      .overrideComponent(CustomerDetailsPage, {
        set: {
          template: '<div></div>',
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(CustomerDetailsPage);
    component = fixture.componentInstance;
    component.customerId = 'cust-123';
  });

  it('should create', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  it('should map customer details including walletBalance correctly', () => {
    fixture.detectChanges();
    expect(component.customer()?.walletBalance).toBe(0);
    expect(component.customer()?.id).toBe('cust-123');
  });

  it('should load customer orders with pagination parameters', () => {
    fixture.detectChanges();
    component.ordersCurrentPage = 0;
    component.ordersPageSize = 10;
    component.loadOrders();

    expect(ordersApiMock.getAll).toHaveBeenCalledWith({
      userId: 'cust-123',
      page: 1,
    });
    expect(component.orders.length).toBe(1);
    expect(component.orders[0].trackingId).toBe('ORD-000001');
    expect(component.ordersTotalRecords).toBe(1);
  });

  it('should handle onOrdersPageChange event and reload orders', () => {
    fixture.detectChanges();
    const event: TableLazyLoadEvent = {
      first: 20,
      rows: 10,
    };

    component.onOrdersPageChange(event);

    expect(component.ordersCurrentPage).toBe(2);
    expect(component.ordersPageSize).toBe(10);
    expect(ordersApiMock.getAll).toHaveBeenCalledWith({
      userId: 'cust-123',
      page: 3,
    });
  });

  describe('Order Status Badges', () => {
    it('should return correct label, class, and icon for completed orders', () => {
      expect(component.getOrderStatusLabel(CustomerOrderStatus.COMPLETED)).toBe('Completed');
      expect(component.getOrderStatusClass(CustomerOrderStatus.COMPLETED)).toBe('order-status-completed');
      expect(component.getOrderStatusIcon(CustomerOrderStatus.COMPLETED)).toBe('pi pi-check-circle');
    });

    it('should return correct label, class, and icon for delivered orders', () => {
      expect(component.getOrderStatusLabel(CustomerOrderStatus.DELIVERED)).toBe('Delivered');
      expect(component.getOrderStatusClass(CustomerOrderStatus.DELIVERED)).toBe('order-status-delivered');
      expect(component.getOrderStatusIcon(CustomerOrderStatus.DELIVERED)).toBe('pi pi-box');
    });

    it('should return correct label, class, and icon for in transit orders', () => {
      expect(component.getOrderStatusLabel(CustomerOrderStatus.IN_TRANSIT)).toBe('In Transit');
      expect(component.getOrderStatusClass(CustomerOrderStatus.IN_TRANSIT)).toBe('order-status-transit');
      expect(component.getOrderStatusIcon(CustomerOrderStatus.IN_TRANSIT)).toBe('pi pi-truck');
    });

    it('should return correct label, class, and icon for cancelled and payment resubmission orders', () => {
      expect(component.getOrderStatusLabel(CustomerOrderStatus.CANCELLED)).toBe('Cancelled');
      expect(component.getOrderStatusClass(CustomerOrderStatus.CANCELLED)).toBe('order-status-danger');
      expect(component.getOrderStatusIcon(CustomerOrderStatus.CANCELLED)).toBe('pi pi-times-circle');

      expect(component.getOrderStatusLabel(CustomerOrderStatus.PAYMENT_RESUBMISSION)).toBe('Payment Resubmission');
      expect(component.getOrderStatusClass(CustomerOrderStatus.PAYMENT_RESUBMISSION)).toBe('order-status-resubmission');
      expect(component.getOrderStatusIcon(CustomerOrderStatus.PAYMENT_RESUBMISSION)).toBe('pi pi-exclamation-circle');
    });

    it('should handle fallback for null or unknown status', () => {
      expect(component.getOrderStatusLabel(null)).toBe('Unknown');
      expect(component.getOrderStatusClass(null)).toBe('order-status-default');
      expect(component.getOrderStatusIcon(null)).toBe('pi pi-info-circle');
    });
  });

  describe('Pending Discounts Indicator', () => {
    it('should initialize pendingDiscountsCount from customerProductDiscounts on fetchData', () => {
      const userWithPending: User = {
        ...mockUser,
        customerProductDiscounts: [
          {
            userId: 'cust-123',
            variationId: 1,
            price: 100,
            adjustedPrice: null,
            status: CustomerProductDiscountStatus.PENDING,
            createdAt: '2026-01-01T00:00:00Z',
            updatedAt: '2026-01-01T00:00:00Z',
          },
          {
            userId: 'cust-123',
            variationId: 2,
            price: 200,
            adjustedPrice: 180,
            status: CustomerProductDiscountStatus.PENDING_ADJUSTMENT,
            createdAt: '2026-01-01T00:00:00Z',
            updatedAt: '2026-01-01T00:00:00Z',
          },
          {
            userId: 'cust-123',
            variationId: 3,
            price: 300,
            adjustedPrice: null,
            status: CustomerProductDiscountStatus.APPROVED,
            createdAt: '2026-01-01T00:00:00Z',
            updatedAt: '2026-01-01T00:00:00Z',
          },
        ],
      };

      customersApiMock.get.mockReturnValue(of({ data: userWithPending }));
      component.fetchData('cust-123');

      expect(component.pendingDiscountsCount()).toBe(2);
    });
  });

  describe('Discount Approval & Rejection Permissions', () => {
    const createMockDiscountRow = (overrides: Partial<EditableCustomerProductDiscountRow> = {}): EditableCustomerProductDiscountRow => ({
      id: 1,
      name: 'Product A',
      sku: 'SKU-1',
      defaultPrice: 100,
      productId: 1,
      product: { id: 1, name: 'Product A' },
      customerProductDiscount: null,
      isApproving: false,
      isRejecting: false,
      ...overrides,
    });

    it('should call approve API when user has CUSTOMER_DISCOUNT_APPROVE permission', () => {
      authServiceMock.hasPermission.mockImplementation((perm: PermissionAction) =>
        perm === PermissionAction.CUSTOMER_DISCOUNT_APPROVE
      );

      const row = createMockDiscountRow({ isApproving: false });

      component.onApproveDiscount(row);

      expect(productDiscountsApiMock.approve).toHaveBeenCalledWith('cust-123', 1);
    });

    it('should NOT call approve API when user lacks CUSTOMER_DISCOUNT_APPROVE permission', () => {
      authServiceMock.hasPermission.mockReturnValue(false);

      const row = createMockDiscountRow({ isApproving: false });

      component.onApproveDiscount(row);

      expect(productDiscountsApiMock.approve).not.toHaveBeenCalled();
    });

    it('should call reject API when user has CUSTOMER_DISCOUNT_APPROVE permission', () => {
      authServiceMock.hasPermission.mockImplementation((perm: PermissionAction) =>
        perm === PermissionAction.CUSTOMER_DISCOUNT_APPROVE
      );

      const row = createMockDiscountRow({ isRejecting: false });

      component.onRejectDiscount(row);

      expect(productDiscountsApiMock.reject).toHaveBeenCalledWith('cust-123', 1);
    });

    it('should NOT call reject API when user lacks CUSTOMER_DISCOUNT_APPROVE permission', () => {
      authServiceMock.hasPermission.mockReturnValue(false);

      const row = createMockDiscountRow({ isRejecting: false });

      component.onRejectDiscount(row);

      expect(productDiscountsApiMock.reject).not.toHaveBeenCalled();
    });
  });
});
