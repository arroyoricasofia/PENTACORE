import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { DialogModule } from 'primeng/dialog';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputNumberModule } from 'primeng/inputnumber';
import { TextareaModule } from 'primeng/textarea';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';

@Component({
  selector: 'app-request-details-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    SelectModule,
    ConfirmDialogModule,
    DialogModule,
    InputGroupModule,
    InputGroupAddonModule,
    InputNumberModule,
    TextareaModule,
    ToastModule,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './request-details-page.html',
  styleUrl: './request-details-page.scss',
})
export class RequestDetailsPage implements OnInit {
  private titleService = inject(Title);

  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

  requestId: string | null = null;
  selectedStatus = '';
  showApproveDialog = false;
  showRejectDialog = false;
  approveRefundAmount: number | null = null;
  rejectReason = '';

  statusOptions = [
    { label: 'Ongoing', value: 'Ongoing' },
    { label: 'Accepted', value: 'Accepted' },
    { label: 'Rejected', value: 'Rejected' },
    { label: 'Completed', value: 'Completed' },
  ];

  // Mock data — replace with real API call using requestId
  request = {
    type: 'Partial Refund',
    status: 'Ongoing',
    dateSubmitted: 'January 1, 2026',
    customer: {
      name: 'Gloria Dela Masinto',
      company: 'PENTACORE',
      email: 'abc@gmail.com',
      phone: '09876352212',
      facebook: 'PentaCore',
      linkedin: 'PentaCore',
      website: 'pentacoreconstructions.com',
    },
    order: {
      productName: 'Oak Marine Laminated Plywood',
      orderId: 'ORD-2025-008',
      imageUrl: 'https://placehold.co/64x64',
    },
    issue: {
      reason: 'Damaged Item',
      description: 'Item arrived damaged. cannot be use anymore.',
      images: [null, null], // replace with actual image URLs
    },
    refund: {
      amount: 1968.0,
      originalMethod: 'Credit/Debit Card',
      refundMethod: 'Credit/Debit Card',
    },
  };

  ngOnInit() {
    this.titleService.setTitle('Request Details | Pentacore');
    this.requestId = this.route.snapshot.paramMap.get('request_id');
    this.selectedStatus = this.request.status;
  }

  getStatusPillClass(status: string): string {
    switch (status) {
      case 'Accepted':
        return 'pill-accepted';
      case 'Completed':
        return 'pill-completed';
      case 'Ongoing':
        return 'pill-ongoing';
      case 'Rejected':
        return 'pill-rejected';
      default:
        return '';
    }
  }

  onApprove() {
    this.approveRefundAmount = this.request.refund.amount;
    this.showApproveDialog = true;
  }

  onReject() {
    this.rejectReason = '';
    this.showRejectDialog = true;
  }

  confirmApprove() {
    this.selectedStatus = 'Accepted';
    this.showApproveDialog = false;
    this.messageService.add({
      severity: 'success',
      summary: 'Request Approved',
      detail: `Refund of ₱${this.approveRefundAmount} has been processed successfully.`,
      life: 4000,
    });
  }

  confirmReject() {
    this.selectedStatus = 'Rejected';
    this.showRejectDialog = false;
    this.messageService.add({
      severity: 'error',
      summary: 'Request Rejected',
      detail: 'The request has been rejected and the customer has been notified.',
      life: 4000,
    });
  }

  onBack() {
    this.confirmationService.confirm({
      message: 'Are you sure you want to go back? Any unsaved changes will be lost.',
      header: 'Leave this page?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, go back',
      rejectLabel: 'Stay',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.router.navigate(['requests/refunds']);
      },
    });
  }
}
