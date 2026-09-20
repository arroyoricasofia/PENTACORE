import { Title } from '@angular/platform-browser';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { SkeletonModule } from 'primeng/skeleton';
import { BadgeModule } from 'primeng/badge';
import { OrdersDashboardStore } from '../../services/dashboard.service';
import { ConversationChannel, PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import { BadgeCountersService } from '../../../../core/services/badge-counters.service';

export interface AttentionItem {
  id: string;
  label: string;
  description: string;
  icon: string;
  badgeKey: string;
  permission: PermissionAction | PermissionAction[];
  routerLink: string;
  actionLabel: string;
  severity: 'danger' | 'warn' | 'info';
}

@Component({
  selector: 'app-orders-dashboard-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    SelectModule,
    SkeletonModule,
    BadgeModule,
  ],
  templateUrl: './orders-dashboard-page.html',
  styleUrl: './orders-dashboard-page.scss',
})
export class OrdersDashboardPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private router = inject(Router);
  readonly store = inject(OrdersDashboardStore);
  protected authService = inject(AuthService);
  protected badgeCounters = inject(BadgeCountersService);

  readonly ConversationChannel = ConversationChannel;
  readonly PermissionAction = PermissionAction;

  readonly ATTENTION_REGISTRY: AttentionItem[] = [
    {
      id: 'orders',
      label: 'Customer Orders',
      description: 'Orders awaiting payment submission, resubmission, or fulfillment action',
      icon: 'pi pi-shopping-bag',
      badgeKey: 'store.orders',
      permission: [PermissionAction.ORDER_READ, PermissionAction.ORDER_UPDATE],
      routerLink: '/orders/list',
      actionLabel: 'View Orders',
      severity: 'warn',
    },
    {
      id: 'payments',
      label: 'Payment Approvals',
      description: 'Customer payment receipts pending review and verification',
      icon: 'pi pi-verified',
      badgeKey: 'store.paymentApprovals',
      permission: [PermissionAction.PAYMENT_APPROVAL_MANAGE, PermissionAction.PAYMENT_APPROVAL_READ],
      routerLink: '/payment-approvals',
      actionLabel: 'Review Payments',
      severity: 'warn',
    },
    {
      id: 'requests',
      label: 'Customer Requests',
      description: 'Return and refund requests pending staff action',
      icon: 'pi pi-comments',
      badgeKey: 'store.requests',
      permission: [PermissionAction.REFUND_READ, PermissionAction.REFUND_APPROVE, PermissionAction.REFUND_MANAGE],
      routerLink: '/requests',
      actionLabel: 'Review Requests',
      severity: 'warn',
    },
    {
      id: 'discounts',
      label: 'Discount Requests',
      description: 'Pending customer product discount approvals',
      icon: 'pi pi-tag',
      badgeKey: 'store.customers',
      permission: [PermissionAction.CUSTOMER_DISCOUNT_APPROVE, PermissionAction.CUSTOMER_DISCOUNT_MANAGE],
      routerLink: '/customers',
      actionLabel: 'Review Discounts',
      severity: 'info',
    },
    {
      id: 'releasing',
      label: 'Order Releasing',
      description: 'Orders ready for pickup or delivery and active release queues',
      icon: 'pi pi-clipboard',
      badgeKey: 'inventory.releasing',
      permission: [PermissionAction.RELEASING_READ, PermissionAction.RELEASING_MANAGE],
      routerLink: '/releasing',
      actionLabel: 'View Releasing',
      severity: 'warn',
    },
    {
      id: 'receiving',
      label: 'Shipment Receiving',
      description: 'Vendor shipments pending check-in and confirmation',
      icon: 'pi pi-truck',
      badgeKey: 'inventory.receiving',
      permission: [PermissionAction.RECEIVING_READ, PermissionAction.RECEIVING_CONFIRM, PermissionAction.RECEIVING_MANAGE],
      routerLink: '/receiving',
      actionLabel: 'View Receiving',
      severity: 'info',
    },
    {
      id: 'ordering',
      label: 'Purchase Orders',
      description: 'Pending purchase requests waiting to be finalized',
      icon: 'pi pi-objects-column',
      badgeKey: 'inventory.ordering',
      permission: [PermissionAction.PROCUREMENT_MANAGE, PermissionAction.PROCUREMENT_READ],
      routerLink: '/purchase-orders',
      actionLabel: 'View Purchase Orders',
      severity: 'warn',
    },
    {
      id: 'adjustments',
      label: 'Stock Adjustments',
      description: 'Inventory adjustments pending supervisor approval',
      icon: 'pi pi-arrows-alt',
      badgeKey: 'inventory.adjustments',
      permission: [PermissionAction.ADJUSTMENT_READ, PermissionAction.ADJUSTMENT_APPROVE],
      routerLink: '/adjustments',
      actionLabel: 'Review Adjustments',
      severity: 'info',
    },
    {
      id: 'discrepancies',
      label: 'Inventory Discrepancies',
      description: 'Physical count variances and discrepancy cases requiring action',
      icon: 'pi pi-exclamation-triangle',
      badgeKey: 'inventory.discrepancies',
      permission: [PermissionAction.DISCREPANCIES_READ, PermissionAction.DISCREPANCIES_APPROVE],
      routerLink: '/discrepancies',
      actionLabel: 'View Discrepancies',
      severity: 'danger',
    },
    {
      id: 'criticalStock',
      label: 'Critical Stock Level',
      description: 'Products at or below physical critical threshold (≤ Critical)',
      icon: 'pi pi-warehouse',
      badgeKey: 'inventory.criticalStock',
      permission: PermissionAction.INVENTORY_READ,
      routerLink: '/inventory?status=CRITICAL',
      actionLabel: 'View Inventory',
      severity: 'danger',
    },
    {
      id: 'lowStock',
      label: 'Low Stock Level',
      description: 'Products below reorder point requiring replenishment',
      icon: 'pi pi-box',
      badgeKey: 'inventory.lowStock',
      permission: PermissionAction.INVENTORY_READ,
      routerLink: '/inventory?status=LOW_STOCK',
      actionLabel: 'View Inventory',
      severity: 'warn',
    },
    {
      id: 'forecastCriticalStockout',
      label: 'Critical Stockout Risk',
      description: 'Imminent stockouts unable to cover minimum 4W demand (P10)',
      icon: 'pi pi-exclamation-triangle',
      badgeKey: 'forecast.criticalStockout',
      permission: PermissionAction.SALES_READ,
      routerLink: '/sales?risk=Critical',
      actionLabel: 'View & Reorder',
      severity: 'danger',
    },
    {
      id: 'forecastHighStockout',
      label: 'High Stockout Risk',
      description: 'Depleted runway projected to stock out during lead time',
      icon: 'pi pi-clock',
      badgeKey: 'forecast.highStockout',
      permission: PermissionAction.SALES_READ,
      routerLink: '/sales?risk=High+Risk',
      actionLabel: 'Review Forecasts',
      severity: 'warn',
    },
    {
      id: 'forecastOverstock',
      label: 'Overstock Risk',
      description: 'Excess inventory > 2.5× peak forecast or stagnant runway',
      icon: 'pi pi-chart-line',
      badgeKey: 'forecast.overstock',
      permission: PermissionAction.SALES_READ,
      routerLink: '/sales?risk=Overstock',
      actionLabel: 'Review Overstock',
      severity: 'info',
    },
  ];

  selectedCategoryId = signal<string>('ALL');

  readonly authorizedItems = computed(() =>
    this.ATTENTION_REGISTRY.filter(item => {
      const perms = Array.isArray(item.permission) ? item.permission : [item.permission];
      return perms.some(p => this.authService.hasPermission(p));
    })
  );

  readonly itemsWithCounts = computed(() =>
    this.authorizedItems().map(item => ({
      ...item,
      count: this.badgeCounters.getBadgeCount(item.badgeKey),
    }))
  );

  readonly totalCount = computed(() =>
    this.itemsWithCounts().reduce((sum, i) => sum + i.count, 0)
  );

  readonly dropdownOptions = computed(() => [
    { id: 'ALL', label: 'All Categories', count: this.totalCount() },
    ...this.itemsWithCounts().map(i => ({ id: i.id, label: i.label, count: i.count })),
  ]);

  readonly displayedItems = computed(() => {
    const sel = this.selectedCategoryId();
    const activeItems = this.itemsWithCounts().filter(i => i.count > 0);
    return sel === 'ALL'
      ? activeItems
      : activeItems.filter(i => i.id === sel);
  });

  ngOnInit(): void {
    this.titleService.setTitle(`Dashboard | ${this.brandThemeService.companyName()}`);
    this.badgeCounters.refresh();
    this.store.startPolling();
    this.store.startConversationStream();
  }

  onView(_type: string): void {
    this.router.navigate(['/orders']);
  }

  navigateToItem(routerLink: string): void {
    this.router.navigateByUrl(routerLink);
  }

  onViewConversation(conversationId: string): void {
    this.router.navigate(['chat'], { queryParams: { id: conversationId } });
  }
}
