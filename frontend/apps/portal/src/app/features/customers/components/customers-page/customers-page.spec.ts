import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CustomersPage } from './customers-page';
import { provideRouter } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { ConfirmationService } from 'primeng/api';
import { signal } from '@angular/core';
import { vi } from 'vitest';
import { CustomerListItem } from '../../services/customers-api';
import { CustomersStore } from '../../store/customers.store';
import { UserType, Meta } from '@pentacore/models';
import { CustomerIndexRequest } from '@pentacore/validators';

describe('CustomersPage', () => {
  let component: CustomersPage;
  let fixture: ComponentFixture<CustomersPage>;
  let mockStore: {
    customers: ReturnType<typeof signal<CustomerListItem[]>>;
    meta: ReturnType<typeof signal<Meta | null>>;
    loading: ReturnType<typeof signal<boolean>>;
    error: ReturnType<typeof signal<string | null>>;
    query: ReturnType<typeof signal<string>>;
    typeFilter: ReturnType<typeof signal<UserType[]>>;
    page: ReturnType<typeof signal<number>>;
    activityFilter: ReturnType<typeof signal<'all' | 'active' | 'inactive' | 'never'>>;
    pendingDiscountsFilter: ReturnType<typeof signal<boolean>>;
    orderStartDate: ReturnType<typeof signal<string | null>>;
    orderEndDate: ReturnType<typeof signal<string | null>>;
    sort: ReturnType<typeof signal<string>>;
    direction: ReturnType<typeof signal<string>>;
    apiParams: ReturnType<typeof signal<CustomerIndexRequest>>;
    totalRecords: ReturnType<typeof signal<number>>;
    setQuery: ReturnType<typeof vi.fn>;
    setTypeFilter: ReturnType<typeof vi.fn>;
    setPage: ReturnType<typeof vi.fn>;
    setActivityFilter: ReturnType<typeof vi.fn>;
    setPendingDiscountsFilter: ReturnType<typeof vi.fn>;
    setOrderTimeline: ReturnType<typeof vi.fn>;
    setSort: ReturnType<typeof vi.fn>;
    load: ReturnType<typeof vi.fn>;
  };

  const mockCustomers: CustomerListItem[] = [
    {
      id: 'cust-1',
      firstName: 'Alice',
      lastName: 'Smith',
      name: 'Alice Smith',
      email: 'alice@example.com',
      normalizedUsername: 'alice@example.com',
      userType: UserType.CUSTOMER,
      isActive: true,
      isEmailVerified: true,
      emailVerifiedAt: null,
      contactNo: '09123456789',
      warehouseScope: null,
      isTwoFactorEnabled: false,
      lastLoginAt: null,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      roles: [],
      customerProfile: null,
      customerSocials: [],
      ordersCount: 3,
      pendingDiscountsCount: 2,
    },
  ];

  beforeEach(async () => {
    mockStore = {
      customers: signal(mockCustomers),
      meta: signal(null),
      loading: signal(false),
      error: signal(null),
      query: signal(''),
      typeFilter: signal([]),
      page: signal(1),
      activityFilter: signal('all'),
      pendingDiscountsFilter: signal(false),
      orderStartDate: signal(null),
      orderEndDate: signal(null),
      sort: signal('createdAt'),
      direction: signal('desc'),
      apiParams: signal({
        page: 1,
        query: undefined,
        type: undefined,
        inactivity: undefined,
        inactivityReason: undefined,
        hasPendingDiscounts: undefined,
        orderStartDate: undefined,
        orderEndDate: undefined,
        sort: 'createdAt',
        direction: 'desc',
      }),
      totalRecords: signal(1),
      setQuery: vi.fn(),
      setTypeFilter: vi.fn(),
      setPage: vi.fn(),
      setActivityFilter: vi.fn(),
      setPendingDiscountsFilter: vi.fn(),
      setOrderTimeline: vi.fn(),
      setSort: vi.fn(),
      load: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [CustomersPage],
      providers: [
        provideRouter([]),
        provideAnimationsAsync('noop'),
        ConfirmationService,
        { provide: CustomersStore, useValue: mockStore },
      ],
    })
      .overrideComponent(CustomersPage, {
        set: {
          template: '<div></div>',
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(CustomersPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should map pendingDiscountsCount into filteredCustomers', () => {
    const list = component.filteredCustomers;
    expect(list.length).toBe(1);
    expect(list[0].pendingDiscountsCount).toBe(2);
  });

  it('should filter by pending discounts when onDiscountsFilterChange is called', () => {
    component.selectedDiscountsFilter = 'pending';
    component.onDiscountsFilterChange();

    expect(mockStore.setPendingDiscountsFilter).toHaveBeenCalledWith(true);
    expect(mockStore.load).toHaveBeenCalled();
  });

  it('should update store sort when onSortChange is called with pendingDiscounts', () => {
    component.selectedSort = 'pendingDiscounts:desc';
    component.onSortChange();

    expect(mockStore.setSort).toHaveBeenCalledWith('pendingDiscounts', 'desc');
    expect(mockStore.load).toHaveBeenCalled();
  });
});
