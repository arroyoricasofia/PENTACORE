import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { SkeletonModule } from 'primeng/skeleton';
import { Router } from '@angular/router';
import { OrdersDashboardStore } from '../../services/dashboard.service';
import { ConversationChannel } from '@pentacore/models';

export interface InactiveCustomer {
  name: string;
  lastOrderDate: string;
  daysInactive: number;
}

import { BadgeModule } from 'primeng/badge';

@Component({
  selector: 'app-orders-dashboard-page',
  standalone: true,
  imports: [CommonModule, ButtonModule, TableModule, SkeletonModule, BadgeModule],
  templateUrl: './orders-dashboard-page.html',
  styleUrl: './orders-dashboard-page.scss',
})
export class OrdersDashboardPage implements OnInit {
  private titleService = inject(Title);
  private router = inject(Router);
  readonly store = inject(OrdersDashboardStore);
  readonly ConversationChannel = ConversationChannel;

  ngOnInit(): void {
    this.titleService.setTitle('Dashboard | Pentacore');
    console.log('[OrdersDashboardPage] ngOnInit executing...');
    this.store.startPolling();
    this.store.startConversationStream();
  }

  onCreateQuotation(): void {
    this.router.navigate(['orders', 'create'], { queryParams: { openSearch: 'true' } });
  }

  onView(type: string): void {
    console.log(`Navigating to view details for: ${type}`);
  }

  onAction(action: string, customerName: string): void {
    console.log(`${action} action triggered for customer: ${customerName}`);
  }

  onViewConversation(conversationId: string): void {
    this.router.navigate(['chat'], { queryParams: { id: conversationId } });
  }
}
