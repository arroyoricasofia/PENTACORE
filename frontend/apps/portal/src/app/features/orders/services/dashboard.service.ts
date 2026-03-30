import { inject } from '@angular/core';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { pipe, switchMap, tap, timer, forkJoin, map, combineLatest, startWith, Observable, catchError, of, EMPTY } from 'rxjs';
import { DashboardApiService } from './dashboard-api';
import { TransmitService } from '../../../shared/services/transmit.service';
import { ConversationDto, CustomerOrderStatus, MessageDto } from '@pentacore/models';
import { InactiveCustomer } from '../components/orders-dashboard-page/orders-dashboard-page';

interface OrdersDashboardState {
  newOrdersCount: number;
  newOrdersYesterday: number;
  newOrdersTrend: 'up' | 'down' | 'neutral';
  newOrdersDiff: number;
  newOrdersLastUpdated: Date;

  totalOrdersCount: number;
  totalOrdersYesterday: number;
  totalOrdersTrend: 'up' | 'down' | 'neutral';
  totalOrdersDiff: number;
  totalOrdersLastUpdated: Date;
  
  inactiveCustomers: InactiveCustomer[];
  conversations: ConversationDto[];
  isLoadingConversations: boolean;
  loading: boolean;
}

export const OrdersDashboardStore = signalStore(
  { providedIn: 'root' },
  withState<OrdersDashboardState>({
    newOrdersCount: 0,
    newOrdersYesterday: 0,
    newOrdersTrend: 'neutral',
    newOrdersDiff: 0,
    newOrdersLastUpdated: new Date(),
    
    totalOrdersCount: 0,
    totalOrdersYesterday: 0,
    totalOrdersTrend: 'neutral',
    totalOrdersDiff: 0,
    totalOrdersLastUpdated: new Date(),
    inactiveCustomers: [],
    conversations: [],
    isLoadingConversations: false,
    loading: false,
  }),
  withMethods((store) => {
    const api = inject(DashboardApiService);
    const transmit = inject(TransmitService);
    const GLOBAL_CHANNEL = 'admin/conversations/events';

    return {
      startPolling: rxMethod<void>(
        pipe(
          switchMap(() => timer(0, 300000).pipe( // Poll every 5 minutes
            switchMap(() => {
              const now = new Date();
              const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
              const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000 - 1);
              const yesterdayStart = new Date(todayStart.getTime() - 24 * 60 * 60 * 1000);
              const yesterdayEnd = new Date(yesterdayStart.getTime() + 24 * 60 * 60 * 1000 - 1);

              return forkJoin({
                newToday: api.getOrders({ status: CustomerOrderStatus.PENDING, from: todayStart, to: todayEnd }),
                newYesterday: api.getOrders({ status: CustomerOrderStatus.PENDING, from: yesterdayStart, to: yesterdayEnd }),
                totalToday: api.getOrders({ from: todayStart, to: todayEnd }),
                totalYesterday: api.getOrders({ from: yesterdayStart, to: yesterdayEnd }),
                // Step 4: Fetch customers and recent orders to calculate inactivity
                customers: api.getCustomers({ page: 1 }),
                recentOrders: api.getOrders({ page: 1 }) // Get recent orders to find last activity
              }).pipe(
                tap(({ newToday, newYesterday, totalToday, totalYesterday, customers, recentOrders }) => {
                  const newDiff = newToday.meta.total - newYesterday.meta.total;
                  const totalDiff = totalToday.meta.total - totalYesterday.meta.total;

                  // Step 4: Inactivity Logic
                  const THRESHOLD_DAYS = 30;
                  const nowMs = now.getTime();
                  const MS_PER_DAY = 1000 * 60 * 60 * 24;

                  const customerInactivity: InactiveCustomer[] = customers.data
                    .map(user => {
                      // Find most recent order for this user in our recent orders sample
                      const userOrders = recentOrders.data.filter(o => o.customer?.id === user.id);
                      const lastOrderDateStr = userOrders.length > 0 
                        ? userOrders[0].createdAt 
                        : user.createdAt || now.toISOString();
                      
                      const lastOrderDate = new Date(lastOrderDateStr);
                      const daysInactive = Math.floor((nowMs - lastOrderDate.getTime()) / MS_PER_DAY);
                      
                      return {
                        name: user.name || 'Unknown Customer',
                        lastOrderDate: lastOrderDate.toLocaleDateString(),
                        daysInactive
                      };
                    })
                    // Filter by 30-day threshold
                    .filter(c => c.daysInactive >= THRESHOLD_DAYS)
                    // Sort descending by inactivity duration
                    .sort((a, b) => b.daysInactive - a.daysInactive)
                    // Limit to Top 5
                    .slice(0, 5);

                  patchState(store, {
                    newOrdersCount: newToday.meta.total,
                    newOrdersYesterday: newYesterday.meta.total,
                    newOrdersTrend: newDiff > 0 ? 'up' : newDiff < 0 ? 'down' : 'neutral',
                    newOrdersDiff: Math.abs(newDiff),
                    newOrdersLastUpdated: new Date(),

                    totalOrdersCount: totalToday.meta.total,
                    totalOrdersYesterday: totalYesterday.meta.total,
                    totalOrdersTrend: totalDiff > 0 ? 'up' : totalDiff < 0 ? 'down' : 'neutral',
                    totalOrdersDiff: Math.abs(totalDiff),
                    totalOrdersLastUpdated: new Date(),

                    inactiveCustomers: customerInactivity
                  });
                })
              );
            })
          ))
        )
      ),

      startConversationStream: rxMethod<void>(
        pipe(
          tap(() => patchState(store, { isLoadingConversations: true })),
          switchMap(() => {
            const initial$: Observable<ConversationDto[]> = api.getConversations({ page: 1 }).pipe(
              map(res => res?.data || []),
              catchError((error) => {
                console.error('Failed to load initial conversations:', error);
                return of([]);
              })
            );

            const sse$: Observable<unknown> = transmit.subscribe<unknown>(GLOBAL_CHANNEL).pipe(
              startWith(null),
              catchError((error) => {
                console.error('SSE Subscription error:', error);
                return of(null);
              })
            );

            return combineLatest([initial$, sse$]).pipe(
              map(([list, event]: [ConversationDto[], unknown]): ConversationDto[] => {
                if (!event) return list;

                const message = event as MessageDto;
                if (!message.conversationId) return list;

                const existingIndex = list.findIndex(c => c.id === message.conversationId);
                
                if (existingIndex >= 0) {
                  const updatedList = [...list];
                  const [conv] = updatedList.splice(existingIndex, 1);
                  return [conv, ...updatedList];
                }
                
                return list;
              }),
              tap((conversations) => {
                const validConversations = Array.isArray(conversations) ? conversations : [];
                patchState(store, { conversations: validConversations, isLoadingConversations: false });
              }),
              catchError((error) => {
                console.error('Error in conversation stream mesh:', error);
                patchState(store, { isLoadingConversations: false });
                return EMPTY;
              })
            );
          })
        )
      ),

      setLoading(loading: boolean) {
        patchState(store, { loading });
      },
    };
  })
);
