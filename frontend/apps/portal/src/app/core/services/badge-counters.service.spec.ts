import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { HttpClient } from '@angular/common/http';
import { of } from 'rxjs';
import { BadgeCountersService } from './badge-counters.service';
import { AuthService } from './auth-service';
import { TransmitService } from '../../shared/services/transmit.service';
import { PortalBadgeCountsDto, UserType } from '@pentacore/models';
import { signal } from '@angular/core';

describe('BadgeCountersService', () => {
  let service: BadgeCountersService;
  let httpMock: { get: ReturnType<typeof vi.fn> };
  let authMock: { isLoggedIn: ReturnType<typeof signal<boolean>>; userType: ReturnType<typeof signal<UserType | null>> };
  let transmitMock: { subscribe: ReturnType<typeof vi.fn>; unsubscribe: ReturnType<typeof vi.fn> };

  const mockCountsDto: PortalBadgeCountsDto = {
    inventory: {
      releasing: 2,
      receiving: 1,
      ordering: 3,
      adjustments: 0,
      discrepancies: 1,
      criticalStock: 4,
      lowStock: 6,
      _total: 17,
    },
    forecast: {
      criticalStockout: 2,
      highStockout: 3,
      overstock: 1,
      _total: 6,
    },
    store: {
      paymentApprovals: 1,
      requests: 0,
      orders: 5,
      customers: 2,
      _total: 8,
    },
    communication: {
      chat: 3,
      _total: 3,
    },
    totals: {
      all: 34,
    },
    byWarehouse: {
      'wh-1': {
        releasing: 1,
        receiving: 1,
        ordering: 1,
        adjustments: 0,
        discrepancies: 0,
        criticalStock: 2,
        lowStock: 3,
        forecastCriticalStockout: 1,
        forecastHighStockout: 2,
        forecastOverstock: 1,
        actionableOrders: 2,
        _total: 14,
      },
    },
  };

  beforeEach(() => {
    httpMock = {
      get: vi.fn().mockReturnValue(of(mockCountsDto)),
    };
    authMock = {
      isLoggedIn: signal(true),
      userType: signal(UserType.ROOT),
    };
    transmitMock = {
      subscribe: vi.fn().mockReturnValue(of({ event: 'badge_update' })),
      unsubscribe: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        BadgeCountersService,
        { provide: HttpClient, useValue: httpMock },
        { provide: AuthService, useValue: authMock },
        { provide: TransmitService, useValue: transmitMock },
      ],
    });

    service = TestBed.inject(BadgeCountersService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should load and resolve unscoped badge counts for all 5 alert tiers', () => {
    service.loadCounts().subscribe();

    expect(service.getBadgeCount('inventory.criticalStock')).toBe(4);
    expect(service.getBadgeCount('inventory.lowStock')).toBe(6);
    expect(service.getBadgeCount('forecast.criticalStockout')).toBe(2);
    expect(service.getBadgeCount('forecast.highStockout')).toBe(3);
    expect(service.getBadgeCount('forecast.overstock')).toBe(1);
    expect(service.getBadgeCount('forecast._total')).toBe(6);
  });

  it('should dynamically scope counts when active warehouse is selected', () => {
    service.loadCounts().subscribe();
    service.setActiveWarehouse('wh-1');

    expect(service.getBadgeCount('inventory.criticalStock')).toBe(2);
    expect(service.getBadgeCount('inventory.lowStock')).toBe(3);
    expect(service.getBadgeCount('forecast.criticalStockout')).toBe(1);
    expect(service.getBadgeCount('forecast.highStockout')).toBe(2);
    expect(service.getBadgeCount('forecast.overstock')).toBe(1);
  });

  it('should fallback to 0 for unknown badge keys', () => {
    service.loadCounts().subscribe();
    expect(service.getBadgeCount('unknown.key')).toBe(0);
    expect(service.getBadgeCount('')).toBe(0);
    expect(service.getBadgeCount(undefined)).toBe(0);
  });
});
