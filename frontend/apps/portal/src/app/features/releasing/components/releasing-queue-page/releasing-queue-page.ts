import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../../../core/services/auth-service';
import { PermissionAction } from '@pentacore/models';
import { Title } from '@angular/platform-browser';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

export interface QueueOrder {
  id: string;
  customerName: string;
  orderId: string;
  status: 'queue' | 'processing';
}
@Component({
  selector: 'app-releasing-queue-page',
  imports: [CommonModule],
  templateUrl: './releasing-queue-page.html',
  styleUrl: './releasing-queue-page.scss',
})
export class ReleasingQueuePage implements OnInit, OnDestroy {
  private titleService = inject(Title);
  protected authService = inject(AuthService);
  protected brandThemeService = inject(BrandThemeService);

  readonly PermissionAction = PermissionAction;

  private refreshInterval: ReturnType<typeof setInterval> | null = null;

  // Mock data — replace with real-time service/websocket
  allOrders: QueueOrder[] = [
    { id: '1', customerName: 'JUAN DELA CRUZ', orderId: 'ORD-2026-001', status: 'queue' },
    { id: '2', customerName: 'JUAN DELA CRUZ', orderId: 'ORD-2026-001', status: 'queue' },
    { id: '3', customerName: 'JUAN DELA CRUZ', orderId: 'ORD-2026-001', status: 'queue' },
    { id: '4', customerName: 'JUAN DELA CRUZ', orderId: 'ORD-2026-001', status: 'queue' },
    { id: '5', customerName: 'JUAN DELA CRUZ', orderId: 'ORD-2026-001', status: 'processing' },
  ];

  queueOrders: QueueOrder[] = [];
  processingOrders: QueueOrder[] = [];

  ngOnInit(): void {
    this.titleService.setTitle(`Releasing Queue | ${this.brandThemeService.companyName()}`);
    this.refreshOrders();

    // Auto-refresh every 30 seconds for real-time updates
    this.refreshInterval = setInterval(() => {
      this.refreshOrders();
    }, 30000);
  }

  ngOnDestroy(): void {
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
    }
  }

  refreshOrders(): void {
    // Replace with actual API/service call:
    // this.releasingService.getOrders().subscribe(orders => {
    //   this.allOrders = orders;
    //   this.splitOrders();
    // });
    this.splitOrders();
  }

  splitOrders(): void {
    this.queueOrders = this.allOrders.filter(o => o.status === 'queue');
    this.processingOrders = this.allOrders.filter(o => o.status === 'processing');
  }
}
