import { CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import {ActivatedRoute, Router, RouterOutlet} from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { ReturnsTabs } from '../returns-tabs/returns-tabs';

export interface RefundRequest {
  id: string;
  requestId: string;
  status: 'Ongoing' | 'Approved' | 'Rejected' | 'Cancelled';
  totalRefundAmount: number;
}

@Component({
  selector: 'app-returns-container-page',
  standalone: true,
  imports: [RouterOutlet, CommonModule,
    ButtonModule,
    ConfirmDialogModule,
    ToastModule,
    ReturnsTabs],
  providers: [ConfirmationService, MessageService],
  templateUrl: './returns-container-page.html',
  styleUrl: './returns-container-page.scss',
})
export class ReturnsContainerPage implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
 
  returnId: string | null = null;
  activeTab: 0 | 1 = 0;
 
  // Shared request data — in real app, fetch by returnId and pass to children via a service
  request: RefundRequest = {
    id: '1',
    requestId: 'REQ-2026-001',
    status: 'Ongoing',
    totalRefundAmount: 5850,
  };
 
  ngOnInit(): void {
    this.returnId = this.route.snapshot.paramMap.get('return_id');
 
    // Set active tab based on current child route
    const childPath = this.route.snapshot.firstChild?.routeConfig?.path;
    this.activeTab = childPath === 'timeline' ? 1 : 0;
 
    // Also update on navigation changes
    this.router.events.subscribe(() => {
      const path = this.route.snapshot.firstChild?.routeConfig?.path;
      this.activeTab = path === 'timeline' ? 1 : 0;
    });
  }
 
  get pageTitle(): string {
    return this.activeTab === 0 ? 'Refund Details' : 'Request Details';
  }
 
  onCancelRequest(): void {
    this.confirmationService.confirm({
      header: 'Cancel Request',
      message: `Are you sure you want to cancel refund request ${this.request.requestId}?`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, Cancel',
      rejectLabel: 'Keep',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-outlined',
      accept: () => {
        this.messageService.add({
          severity: 'info',
          summary: 'Request Cancelled',
          detail: `Refund request ${this.request.requestId} has been cancelled.`,
          life: 4000,
        });
      },
    });
  }}
