import { ComponentFixture, TestBed } from '@angular/core/testing';

import { OrdersListPage } from './orders-list-page';
import { provideRouter } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { CustomerOrdersStore } from '../../../store/customer-orders.store';
import { signal } from '@angular/core';

describe('OrdersListPage', () => {
  let component: OrdersListPage;
  let fixture: ComponentFixture<OrdersListPage>;

  beforeEach(async () => {
    const mockStore = {
      orders: signal([]),
      loading: signal(false),
      error: signal(null),
      search: signal(''),
      status: signal(null),
      page: signal(1),
      pageSize: signal(20),
      meta: signal(null),
      apiParams: signal({}),
      totalRecords: signal(0),
      currentPage: signal(1),
      lastPage: signal(1),
      load: () => {
        // Intentionally empty
      },
      setSearch: () => {
        // Intentionally empty
      },
      setStatus: () => {
        // Intentionally empty
      },
      setFrom: () => {
        // Intentionally empty
      },
      setTo: () => {
        // Intentionally empty
      },
      setPage: () => {
        // Intentionally empty
      },
      resetFilters: () => {
        // Intentionally empty
      },
    };

    await TestBed.configureTestingModule({
      imports: [OrdersListPage],
      providers: [
        provideRouter([]),
        provideAnimationsAsync('noop'),
        { provide: CustomerOrdersStore, useValue: mockStore },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(OrdersListPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
