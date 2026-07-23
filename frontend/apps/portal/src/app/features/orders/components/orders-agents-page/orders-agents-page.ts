import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TableModule, TableLazyLoadEvent } from 'primeng/table';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { MessageModule } from 'primeng/message';
import { TooltipModule } from 'primeng/tooltip';
import { CustomerOrdersApiService, CategoryItemSummary } from '../../services/customer-orders-api';
import { AccountsApiService } from '../../../accounts/services/accounts-api';
import { AuthService } from '../../../../core/services/auth-service';
import { CustomerOrder, PermissionAction, CustomerOrderStatus } from '@pentacore/models';
import { CustomerOrderIndexRequestRaw } from '@pentacore/validators';

@Component({
  selector: 'app-orders-agents-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    TableModule,
    IconFieldModule,
    InputIconModule,
    InputTextModule,
    SelectModule,
    TagModule,
    MessageModule,
    TooltipModule,
  ],
  templateUrl: './orders-agents-page.html',
  styleUrl: './orders-agents-page.scss',
})
export class OrdersAgentsPage implements OnInit {
  private customerOrdersApi = inject(CustomerOrdersApiService);
  private accountsApi = inject(AccountsApiService);
  public authService = inject(AuthService);
  private router = inject(Router);

  PermissionAction = PermissionAction;

  orders = signal<CustomerOrder[]>([]);
  totalRecords = signal(0);
  loading = signal(false);
  error = signal<string | null>(null);
  itemSummary = signal<CategoryItemSummary[]>([]);

  selectedAgentId = signal<string>('');
  searchValue = signal<string>('');
  page = signal(1);
  pageSize = signal(20);

  agentOptions = signal<{ label: string; value: string }[]>([
    { label: 'All Agents', value: '' },
    { label: 'Office Account', value: 'office' },
  ]);

  overallQuantitySold = computed(() =>
    this.itemSummary().reduce((sum, item) => sum + (item.totalQuantitySold || 0), 0)
  );

  overallRevenue = computed(() =>
    this.itemSummary().reduce((sum, item) => sum + (item.totalRevenue || 0), 0)
  );

  ngOnInit(): void {
    this.loadAgentOptions();
    this.loadOrders();
  }

  loadAgentOptions(): void {
    this.accountsApi.getNames().subscribe({
      next: users => {
        const mapped = users.map(u => ({
          label: `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email,
          value: u.id,
        }));
        this.agentOptions.set([
          { label: 'All Agents', value: '' },
          { label: 'Office Account', value: 'office' },
          ...mapped,
        ]);
      },
      error: err => console.error('Failed to load agent names', err),
    });
  }

  loadOrders(): void {
    this.loading.set(true);
    this.error.set(null);

    const params: CustomerOrderIndexRequestRaw = {
      page: this.page(),
      getItems: true,
    };
    if (this.selectedAgentId()) {
      params.agentId = this.selectedAgentId();
    }
    if (this.searchValue().trim()) {
      params.search = this.searchValue().trim();
    }

    this.customerOrdersApi.getAll(params).subscribe({
      next: res => {
        this.orders.set(res.data || []);
        this.totalRecords.set(res.meta?.total ?? 0);
        this.itemSummary.set(res.itemSummary || []);
        this.loading.set(false);
      },
      error: err => {
        console.error('[OrdersAgentsPage] load error:', err);
        this.error.set(err.error?.message || err.message || 'Failed to load agent orders');
        this.loading.set(false);
      },
    });
  }

  onAgentChange(agentId: string): void {
    this.selectedAgentId.set(agentId);
    this.page.set(1);
    this.loadOrders();
  }

  onSearch(): void {
    this.page.set(1);
    this.loadOrders();
  }

  onPageChange(event: TableLazyLoadEvent): void {
    const newPage =
      event.first !== undefined && event.rows ? Math.floor(event.first / event.rows) + 1 : 1;
    this.page.set(newPage);
    this.loadOrders();
  }

  onViewOrder(orderId: string): void {
    this.router.navigate(['orders', orderId]);
  }

  getAgentDisplayName(order: CustomerOrder): string {
    if (order.agent) {
      const name = `${order.agent.firstName || ''} ${order.agent.lastName || ''}`.trim();
      return name || 'Office';
    }
    return 'Office';
  }

  getStatusSeverity(order: CustomerOrder): string {
    const status = order.status;
    switch (status) {
      case CustomerOrderStatus.COMPLETED:
      case CustomerOrderStatus.DELIVERED:
        return 'success';
      case CustomerOrderStatus.CANCELLED:
      case CustomerOrderStatus.FAILED_TRANSIT:
        return 'danger';
      case CustomerOrderStatus.AWAITING_STOCK:
      case CustomerOrderStatus.PENDING_PAYMENT:
        return 'warning';
      default:
        return 'info';
    }
  }
}
