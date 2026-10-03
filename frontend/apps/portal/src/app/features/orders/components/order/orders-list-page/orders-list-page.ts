import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { TableModule, TableLazyLoadEvent } from 'primeng/table';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { MessageModule } from 'primeng/message';
import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';
import { DatePickerModule } from 'primeng/datepicker';
import { CheckboxModule } from 'primeng/checkbox';
import { TooltipModule } from 'primeng/tooltip';
import { Router } from '@angular/router';
import { Subject, Subscription } from 'rxjs';
import { debounceTime } from 'rxjs/operators';
import { CustomerOrdersStore } from '../../../store/customer-orders.store';
import { CustomerOrderStatus, CustomerOrder, PermissionAction, ORDER_STATUS_GROUPS } from '@pentacore/models';
import { AuthService } from '../../../../../core/services/auth-service';
import { BrandThemeService } from '../../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-orders-list-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    TableModule,
    IconFieldModule,
    InputIconModule,
    InputTextModule,
    AutoCompleteModule,
    MessageModule,
    SelectModule,
    SelectButtonModule,
    DatePickerModule,
    CheckboxModule,
    TooltipModule,
  ],
  templateUrl: './orders-list-page.html',
  styleUrl: './orders-list-page.scss',
})
export class OrdersListPage implements OnInit, OnDestroy {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  protected store = inject(CustomerOrdersStore);
  private router = inject(Router);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;

  searchValue = '';
  selectedStatusGroup = 'all';
  selectedStatus: CustomerOrderStatus | null = null;
  dateRange: (Date | null)[] | null = null;
  onlyMyOrders = false;

  private searchSubject = new Subject<void>();
  private searchSub?: Subscription;

  statusGroupOptions = [
    { label: 'All Orders', value: 'all' },
    { label: 'Pending Payment', value: 'payment' },
    { label: 'Ready for Fulfillment', value: 'fulfillment' },
    { label: 'In Transit', value: 'transit' },
    { label: 'Completed', value: 'completed' },
    { label: 'Returns', value: 'returns' },
    { label: 'Cancelled', value: 'cancelled' },
  ];

  get availableStatusOptions() {
    if (this.selectedStatusGroup && this.selectedStatusGroup !== 'all') {
      const group = ORDER_STATUS_GROUPS[this.selectedStatusGroup];
      if (group) {
        return group.statuses.map(s => ({
          label: this.formatStatusLabel(s),
          value: s,
        }));
      }
    }
    return Object.values(CustomerOrderStatus).map(s => ({
      label: this.formatStatusLabel(s),
      value: s,
    }));
  }

  formatStatusLabel(status: string): string {
    if (status === CustomerOrderStatus.PAYMENT_RESUBMISSION) {
      return 'Payment Resubmission';
    }
    return status
      .split('_')
      .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  }

  ngOnInit(): void {
    this.titleService.setTitle(`Orders | ${this.brandThemeService.companyName()}`);
    this.store.load();

    this.searchSub = this.searchSubject.pipe(debounceTime(300)).subscribe(() => {
      this.onSearch();
    });
  }

  ngOnDestroy(): void {
    this.searchSub?.unsubscribe();
  }

  onSearchInput(): void {
    this.searchSubject.next();
  }

  onSearchClear(): void {
    this.searchValue = '';
    this.onSearch();
  }

  onSearch() {
    this.store.setSearch(this.searchValue.trim());
    this.store.load();
  }

  onStatusGroupChange(groupKey: string): void {
    this.selectedStatusGroup = groupKey || 'all';
    this.selectedStatus = null;
    if (!groupKey || groupKey === 'all') {
      this.store.setStatusGroup('all', null);
    } else {
      const group = ORDER_STATUS_GROUPS[groupKey];
      this.store.setStatusGroup(groupKey, group ? group.statuses : null);
    }
    this.store.load();
  }

  onStatusChange(status: CustomerOrderStatus | null): void {
    this.selectedStatus = status;
    if (status) {
      const foundGroup = Object.values(ORDER_STATUS_GROUPS).find(g =>
        g.statuses.includes(status)
      );
      this.selectedStatusGroup = foundGroup ? foundGroup.key : 'all';
      this.store.setStatus(status);
    } else if (this.selectedStatusGroup && this.selectedStatusGroup !== 'all') {
      const group = ORDER_STATUS_GROUPS[this.selectedStatusGroup];
      this.store.setStatus(group ? group.statuses : null);
    } else {
      this.store.setStatus(null);
    }
    this.store.load();
  }

  onDateRangeChange(range: (Date | null)[] | null): void {
    this.dateRange = range;
    const from = Array.isArray(range) && range[0] ? range[0] : null;
    const to = Array.isArray(range) && range[1] ? range[1] : null;

    this.store.setFrom(from);
    this.store.setTo(to);
    this.store.load();
  }

  onMyOrdersChange(checked: boolean): void {
    this.onlyMyOrders = checked;
    const currentUserId = this.authService.currentUser()?.id;
    this.store.setAgentId(checked && currentUserId ? currentUserId : null);
    this.store.load();
  }

  toggleMyOrders(): void {
    this.onMyOrdersChange(!this.onlyMyOrders);
  }

  clearFilters(): void {
    this.selectedStatus = null;
    this.selectedStatusGroup = 'all';
    this.dateRange = null;
    this.searchValue = '';
    this.onlyMyOrders = false;
    this.store.setSearch('');
    this.store.setStatusGroup('all', null);
    this.store.setFrom(null);
    this.store.setTo(null);
    this.store.setAgentId(null);
    this.store.load();
  }

  hasActiveFilters(): boolean {
    const hasDate = Array.isArray(this.dateRange) && (!!this.dateRange[0] || !!this.dateRange[1]);
    return !!(
      (this.selectedStatusGroup && this.selectedStatusGroup !== 'all') ||
      this.selectedStatus ||
      hasDate ||
      this.searchValue ||
      this.onlyMyOrders
    );
  }

  onPageChange(event: TableLazyLoadEvent) {
    const rows = event.rows ?? 20;
    const first = event.first ?? 0;
    const pageIndex = Math.floor(first / rows);
    this.store.setPage(pageIndex + 1);
    this.store.load();
  }

  onView(orderId: string) {
    this.router.navigate(['/orders', orderId]);
  }

  onCreate() {
    this.router.navigate(['/orders', 'create']);
  }

  getDisplayStatus(order: CustomerOrder): string {
    if (order.status === CustomerOrderStatus.PAYMENT_RESUBMISSION) {
      return 'Payment Resubmission';
    }
    if (order.paymentApprovals && order.paymentApprovals.length > 0) {
      const latestApproval = order.paymentApprovals[0];
      const approvalStatus = latestApproval.status?.toLowerCase();
      if (approvalStatus === 'for_resubmission') {
        return 'Payment Resubmission';
      }
      if (approvalStatus === 'pending') {
        return 'Payment Under Review';
      }
    }
    if (order.status === CustomerOrderStatus.PENDING_PAYMENT) {
      return 'Pending Payment';
    }
    return order.status ? order.status.replace(/_/g, ' ') : 'Unknown';
  }

  getStatusSeverity(order: CustomerOrder): string {
    const displayStatus = this.getDisplayStatus(order);
    if (displayStatus === 'Payment Resubmission' || order.status === CustomerOrderStatus.PAYMENT_RESUBMISSION) {
      return 'resubmission';
    }
    if (displayStatus === 'Payment Under Review' || displayStatus === 'Pending Payment') {
      return 'warn';
    }

    const status = order.status;
    if (!status) return 'secondary';
    switch (status) {
      case CustomerOrderStatus.COMPLETED:
      case CustomerOrderStatus.DELIVERED:
        return 'success';
      case CustomerOrderStatus.PENDING:
      case CustomerOrderStatus.FOR_DELIVERY:
      case CustomerOrderStatus.FOR_PICKUP:
        return 'warn';
      case CustomerOrderStatus.CANCELLED:
      case CustomerOrderStatus.FAILED_TRANSIT:
      case CustomerOrderStatus.RETURNED:
        return 'danger';
      case CustomerOrderStatus.IN_TRANSIT:
      case CustomerOrderStatus.CANCEL_REQUESTED:
        return 'info';
      default:
        return 'secondary';
    }
  }
}
