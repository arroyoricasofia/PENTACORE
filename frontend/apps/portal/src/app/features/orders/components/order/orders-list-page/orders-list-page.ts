import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { TableModule, TableLazyLoadEvent } from 'primeng/table';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { MessageModule } from 'primeng/message';
import { Router } from '@angular/router';
import { OrderFilter, OrdersFilterModal } from '../../orders-filter-modal/orders-filter-modal';
import { CustomerOrdersStore } from '../../../store/customer-orders.store';
import { CustomerOrderStatus, CustomerOrder, PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../../core/services/auth-service';
import {BrandThemeService} from '../../../../../core/services/brand-theme.service';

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
    OrdersFilterModal,
    MessageModule,
  ],
  templateUrl: './orders-list-page.html',
  styleUrl: './orders-list-page.scss',
})
export class OrdersListPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  protected store = inject(CustomerOrdersStore);
  private router = inject(Router);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;

  showFilterDialog = false;
  searchValue = '';

  ngOnInit(): void {
    this.titleService.setTitle(`Orders | ${this.brandThemeService.companyName()}`);
    this.store.load();
  }

  onSearch() {
    this.store.setSearch(this.searchValue);
    this.store.load();
  }

  onPageChange(event: TableLazyLoadEvent) {
    const rows = event.rows ?? 20;
    const first = event.first ?? 0;
    const pageIndex = Math.floor(first / rows);
    this.store.setPage(pageIndex + 1);
    this.store.load();
  }

  onFilterApplied(filter: OrderFilter) {
    this.store.setStatus(filter.status);
    this.store.setFrom(filter.from);
    this.store.setTo(filter.to);
    this.store.setWarehouseId(filter.warehouseId);
    this.store.setUserId(filter.userId);
    this.store.load();
  }

  onView(orderId: string) {
    this.router.navigate(['orders', orderId]);
  }

  onCreate() {
    this.router.navigate(['orders', 'create']);
  }

  getDisplayStatus(order: CustomerOrder): string {
    if (order.status === CustomerOrderStatus.PAYMENT_RESUBMISSION) {
      return 'Payment Resubmission';
    }
    if (order.paymentApprovals && order.paymentApprovals.length > 0) {
      const latestApproval = order.paymentApprovals[0];
      if (latestApproval.status === 'for_resubmission') {
        return 'Payment Resubmission';
      }
      if (latestApproval.status === 'pending') {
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
