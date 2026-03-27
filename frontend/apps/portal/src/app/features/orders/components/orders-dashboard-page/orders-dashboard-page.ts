import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { Router } from '@angular/router';

@Component({
  selector: 'app-orders-dashboard-page',
  standalone: true,
  imports: [CommonModule, ButtonModule, TableModule],
  templateUrl: './orders-dashboard-page.html',
  styleUrl: './orders-dashboard-page.scss',
})
export class OrdersDashboardPage implements OnInit {
  private titleService = inject(Title);

  ngOnInit(): void {
    this.titleService.setTitle('Orders Dashboard | Pentacore');
  }

  private router = inject(Router);

  conversations = [1, 2, 3, 4, 5];

  inactiveCustomers = [
    { name: 'John Doe', lastOrderDate: '2023-10-01', daysInactive: 45 },
    { name: 'Jane Smith', lastOrderDate: '2023-09-15', daysInactive: 61 },
    { name: 'Bob Johnson', lastOrderDate: '2023-10-10', daysInactive: 36 },
  ];

  onCreateQuotation(): void {
    this.router.navigate(['orders', 'create']);
  }

  onView(type: string): void {
    alert(`View link clicked for: ${type}`);
  }

  onAction(action: string, customer: string): void {
    alert(`${action} action triggered for customer: ${customer}`);
  }
}
