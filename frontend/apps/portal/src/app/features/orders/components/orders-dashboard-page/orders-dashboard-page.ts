import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { SkeletonModule } from 'primeng/skeleton';
import { Router } from '@angular/router';
import { OrdersDashboardStore } from '../../services/dashboard.service';
import { ConversationChannel, PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';

export interface InactiveCustomer {
  name: string;
  lastOrderDate: string;
  daysInactive: number;
}

import { BadgeModule } from 'primeng/badge';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-orders-dashboard-page',
  standalone: true,
  imports: [CommonModule, ButtonModule, TableModule, SkeletonModule, BadgeModule],
  templateUrl: './orders-dashboard-page.html',
  styleUrl: './orders-dashboard-page.scss',
})
export class OrdersDashboardPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private router = inject(Router);
  readonly store = inject(OrdersDashboardStore);
  protected authService = inject(AuthService);
  readonly ConversationChannel = ConversationChannel;
  readonly PermissionAction = PermissionAction;

  ngOnInit(): void {
    this.titleService.setTitle(`Dashboard | ${this.brandThemeService.companyName()}`);
    this.store.startPolling();
    this.store.startConversationStream();
  }

  onView(_type: string): void {
    this.router.navigate(['/orders']);
  }

  onAction(_action: string, _customerName: string): void {
    // Intentionally empty
  }

  onViewConversation(conversationId: string): void {
    this.router.navigate(['chat'], { queryParams: { id: conversationId } });
  }
}
