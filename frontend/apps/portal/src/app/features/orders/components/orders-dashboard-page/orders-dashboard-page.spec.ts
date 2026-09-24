import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { OrdersDashboardPage } from './orders-dashboard-page';
import { OrdersDashboardStore } from '../../services/dashboard.service';
import { BadgeCountersService } from '../../../../core/services/badge-counters.service';
import { AuthService } from '../../../../core/services/auth-service';

describe('OrdersDashboardPage', () => {
  let component: OrdersDashboardPage;
  let fixture: ComponentFixture<OrdersDashboardPage>;
  let badgeCountFn: ReturnType<typeof signal<(key?: string) => number>>;

  beforeEach(async () => {
    badgeCountFn = signal((_key?: string) => 0);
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
            getBadgeCount: vi.fn().mockImplementation((key?: string) => badgeCountFn()(key)),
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

  it('should compute authorizedItems from ATTENTION_REGISTRY with permission check', () => {
    const items = component.authorizedItems();
    expect(items.length).toBe(component.ATTENTION_REGISTRY.length);
    const orderItem = items.find(i => i.id === 'orders');
    expect(orderItem).toBeDefined();
    expect(orderItem?.badgeKey).toBe('store.orders');
  });

  it('should map badge counts using BadgeCountersService', () => {
    badgeCountFn.set((key?: string) => {
      if (key === 'store.orders') return 5;
      if (key === 'store.paymentApprovals') return 2;
      return 0;
    });

    const items = component.itemsWithCounts();
    const orderItem = items.find(i => i.id === 'orders');
    expect(orderItem?.count).toBe(5);

    const paymentItem = items.find(i => i.id === 'payments');
    expect(paymentItem?.count).toBe(2);
  });

  it('should include physical stock alerts and exclude projected forecast alerts in ATTENTION_REGISTRY', () => {
    const ids = component.ATTENTION_REGISTRY.map(i => i.id);
    expect(ids).toContain('criticalStock');
    expect(ids).toContain('lowStock');
    expect(ids).not.toContain('forecastCriticalStockout');
    expect(ids).not.toContain('forecastHighStockout');
    expect(ids).not.toContain('forecastOverstock');
  });
});

