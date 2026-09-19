import {
  computed,
  DestroyRef,
  effect,
  inject,
  Injectable,
  signal,
} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subscription, tap } from 'rxjs';
import {
  PortalBadgeCountsDto,
  UserType,
} from '@pentacore/models';
import { AuthService } from './auth-service';
import { TransmitService } from '../../shared/services/transmit.service';

@Injectable({
  providedIn: 'root',
})
export class BadgeCountersService {
  private http = inject(HttpClient);
  private authService = inject(AuthService);
  private transmitService = inject(TransmitService);
  private destroyRef = inject(DestroyRef);

  private _rawCounts = signal<PortalBadgeCountsDto | null>(null);
  private _activeWarehouseId = signal<string | null>(null);
  private _isLoading = signal<boolean>(false);

  readonly rawCounts = this._rawCounts.asReadonly();
  readonly activeWarehouseId = this._activeWarehouseId.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();

  /**
   * Dynamically resolved badge counts considering optional warehouse filtering.
   * If a specific warehouse filter is active and exists in `byWarehouse`, warehouse-scoped
   * numbers are resolved for that warehouse; otherwise overall authorized totals are used.
   */
  readonly counts = computed<PortalBadgeCountsDto | null>(() => {
    const raw = this._rawCounts();
    if (!raw) return null;

    const warehouseId = this._activeWarehouseId();
    if (!warehouseId || !raw.byWarehouse || !raw.byWarehouse[warehouseId]) {
      return raw;
    }

    const wb = raw.byWarehouse[warehouseId];
    const inventoryTotal =
      wb.releasing +
      wb.receiving +
      wb.ordering +
      wb.adjustments +
      wb.discrepancies +
      wb.criticalStock +
      wb.lowStock;

    const forecastTotal =
      wb.forecastCriticalStockout +
      wb.forecastHighStockout +
      wb.forecastOverstock;

    const storeTotal =
      raw.store.paymentApprovals +
      raw.store.requests +
      wb.actionableOrders +
      raw.store.customers;

    const communicationTotal = raw.communication.chat;
    const grandTotal = inventoryTotal + forecastTotal + storeTotal + communicationTotal;

    return {
      inventory: {
        releasing: wb.releasing,
        receiving: wb.receiving,
        ordering: wb.ordering,
        adjustments: wb.adjustments,
        discrepancies: wb.discrepancies,
        criticalStock: wb.criticalStock,
        lowStock: wb.lowStock,
        _total: inventoryTotal,
      },
      forecast: {
        criticalStockout: wb.forecastCriticalStockout,
        highStockout: wb.forecastHighStockout,
        overstock: wb.forecastOverstock,
        _total: forecastTotal,
      },
      store: {
        paymentApprovals: raw.store.paymentApprovals,
        requests: raw.store.requests,
        orders: wb.actionableOrders,
        customers: raw.store.customers,
        _total: storeTotal,
      },
      communication: {
        chat: raw.communication.chat,
        _total: communicationTotal,
      },
      totals: {
        all: grandTotal,
      },
      byWarehouse: raw.byWarehouse,
    };
  });

  private transmitSub: Subscription | null = null;
  private readonly BADGES_CHANNEL = 'portal/badges';

  constructor() {
    // React to auth lifecycle changes
    effect(() => {
      const isLoggedIn = this.authService.isLoggedIn();
      const userType = this.authService.userType();

      const isStaffOrAdmin =
        isLoggedIn &&
        userType !== null &&
        userType !== UserType.CUSTOMER &&
        userType !== UserType.GUEST_CUSTOMER;

      if (isStaffOrAdmin) {
        this.refresh();
        this.initRealtimeSubscription();
      } else {
        this.cleanup();
      }
    });

    // Window focus / tab visibility change listener
    const onVisibilityChange = () => {
      if (
        document.visibilityState === 'visible' &&
        this.authService.isLoggedIn()
      ) {
        this.refresh();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);

    this.destroyRef.onDestroy(() => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      this.cleanup();
    });
  }

  /**
   * Sets or clears the active warehouse filter for badge metrics.
   */
  setActiveWarehouse(warehouseId: string | null): void {
    this._activeWarehouseId.set(warehouseId);
  }

  /**
   * Loads the latest badge counts from the backend endpoint.
   */
  loadCounts(): Observable<PortalBadgeCountsDto> {
    this._isLoading.set(true);
    return this.http.get<PortalBadgeCountsDto>('portal/badge-counts').pipe(
      tap({
        next: data => {
          this._rawCounts.set(data);
          this._isLoading.set(false);
        },
        error: err => {
          console.error('[BadgeCountersService] Failed to load badge counts:', err);
          this._isLoading.set(false);
        },
      })
    );
  }

  /**
   * Triggers an asynchronous refresh of badge counts.
   */
  refresh(): void {
    this.loadCounts().subscribe();
  }

  /**
   * Resolves a numeric badge count from a dot-separated badge key (e.g. 'inventory.releasing').
   */
  getBadgeCount(badgeKey?: string): number {
    if (!badgeKey) return 0;
    const currentCounts = this.counts();
    if (!currentCounts) return 0;

    const parts = badgeKey.split('.');
    let current: unknown = currentCounts;

    for (const part of parts) {
      if (current && typeof current === 'object' && part in current) {
        current = (current as Record<string, unknown>)[part];
      } else {
        return 0;
      }
    }

    return typeof current === 'number' ? current : 0;
  }

  private initRealtimeSubscription(): void {
    if (this.transmitSub) return;

    this.transmitSub = this.transmitService
      .subscribe<{ event: string }>(this.BADGES_CHANNEL)
      .subscribe({
        next: eventPayload => {
          console.log('[BadgeCountersService] Realtime badge update event received:', eventPayload);
          this.refresh();
        },
        error: err => {
          console.error('[BadgeCountersService] SSE channel error:', err);
        },
      });
  }

  private cleanup(): void {
    if (this.transmitSub) {
      this.transmitSub.unsubscribe();
      this.transmitSub = null;
    }
    this.transmitService.unsubscribe(this.BADGES_CHANNEL);
    this._rawCounts.set(null);
    this._activeWarehouseId.set(null);
  }
}
