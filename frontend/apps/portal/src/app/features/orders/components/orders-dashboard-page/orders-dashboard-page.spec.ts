import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { vi } from 'vitest';
import { OrdersDashboardPage } from './orders-dashboard-page';
import { OrdersDashboardStore } from '../../services/dashboard.service';

describe('OrdersDashboardPage', () => {
  let component: OrdersDashboardPage;
  let fixture: ComponentFixture<OrdersDashboardPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrdersDashboardPage],
      providers: [
        {
          provide: OrdersDashboardStore,
          useValue: {
            startPolling: vi.fn(),
            startConversationStream: vi.fn(),
            newOrdersCount: signal(0),
            newOrdersYesterday: signal(0),
            newOrdersTrend: signal('neutral'),
            newOrdersDiff: signal(0),
            newOrdersLastUpdated: signal(new Date()),
            totalOrdersCount: signal(0),
            totalOrdersYesterday: signal(0),
            totalOrdersTrend: signal('neutral'),
            totalOrdersDiff: signal(0),
            totalOrdersLastUpdated: signal(new Date()),
            inactiveCustomers: signal([]),
            conversations: signal([]),
            isLoadingConversations: signal(false),
            loading: signal(false),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(OrdersDashboardPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
