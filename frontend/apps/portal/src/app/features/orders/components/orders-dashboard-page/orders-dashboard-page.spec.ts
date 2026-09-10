import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { vi } from 'vitest';
import { OrdersDashboardPage } from './orders-dashboard-page';
import { OrdersDashboardStore } from '../../services/dashboard.service';
import { BadgeCountersService } from '../../../../core/services/badge-counters.service';
import { AuthService } from '../../../../core/services/auth-service';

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
            conversations: signal([]),
            isLoadingConversations: signal(false),
            loading: signal(false),
          },
        },
        {
          provide: BadgeCountersService,
          useValue: {
            refresh: vi.fn(),
            getBadgeCount: vi.fn().mockReturnValue(0),
            counts: signal(null),
          },
        },
        {
          provide: AuthService,
          useValue: {
            hasPermission: vi.fn().mockReturnValue(true),
            isLoggedIn: vi.fn().mockReturnValue(true),
            userType: signal(null),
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
