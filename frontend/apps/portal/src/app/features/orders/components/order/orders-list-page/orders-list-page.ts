import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { AutoCompleteCompleteEvent, AutoCompleteModule } from 'primeng/autocomplete';
import { Router } from '@angular/router';
import { OrderFilter, OrdersFilterModal } from '../../orders-filter-modal/orders-filter-modal';

@Component({
  selector: 'app-orders-list-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    TableModule,
    InputGroupModule,
    InputGroupAddonModule,
    AutoCompleteModule,
    OrdersFilterModal,
  ],
  templateUrl: './orders-list-page.html',
  styleUrl: './orders-list-page.scss',
})
export class OrdersListPage implements OnInit {
  private titleService = inject(Title);

  ngOnInit(): void {
    this.titleService.setTitle('Orders | Pentacore');
  }

  private router = inject(Router);

  showFilterDialog = false;

  orders = [
    { id: '1001', date: '2024-05-20', customer: 'John Doe', total: 150.0, status: 'Pending' },
    { id: '1002', date: '2024-05-21', customer: 'Jane Smith', total: 245.5, status: 'Completed' },
    { id: '1003', date: '2024-05-22', customer: 'Bob Johnson', total: 89.99, status: 'Cancelled' },
  ];

  searchValue = '';
  filteredSuggestions: string[] = [];

  get filteredOrders() {
    if (!this.searchValue) return this.orders;
    const query = this.searchValue.toLowerCase();
    return this.orders.filter(
      o => o.customer.toLowerCase().includes(query) || o.id.toLowerCase().includes(query)
    );
  }

  onSearchComplete(event: AutoCompleteCompleteEvent) {
    this.filteredSuggestions = this.orders
      .map(o => o.customer)
      .filter(name => name.toLowerCase().includes(event.query.toLowerCase()));
  }

  onFilterApplied(filter: OrderFilter) {
    console.log('Filter applied:', filter);
    // apply filter logic here
  }

  onCreate() {
    this.router.navigate(['orders', 'create']);
  }

  onView(orderId: string) {
    this.router.navigate(['orders', orderId]);
  }

  getStatusSeverity(status: string): string {
    switch (status.toLowerCase()) {
      case 'completed':
        return 'success';
      case 'pending':
        return 'warn';
      case 'cancelled':
        return 'danger';
      default:
        return 'secondary';
    }
  }
}
