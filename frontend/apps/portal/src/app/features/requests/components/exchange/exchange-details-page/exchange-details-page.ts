import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService, MessageService } from 'primeng/api';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { ToastModule } from 'primeng/toast';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputNumberModule } from 'primeng/inputnumber';
import {BrandThemeService} from '../../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-exchange-details-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    SelectModule,
    ConfirmDialogModule,
    DialogModule,
    InputTextModule,
    TextareaModule,
    ToastModule,
    InputGroupModule,
    InputGroupAddonModule,
    InputNumberModule,
  ],
  providers: [MessageService],
  templateUrl: './exchange-details-page.html',
  styleUrl: './exchange-details-page.scss',
})
export class ExchangeDetailsPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);

  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

  exchangeId: string | null = null;
  selectedStatus = '';

  showApproveDialog = false;
  showRejectDialog = false;
  approveExchangeAmount: number | null = null;
  rejectReason = '';

  statusOptions = [
    { label: 'Ongoing', value: 'Ongoing' },
    { label: 'Accepted', value: 'Accepted' },
    { label: 'Rejected', value: 'Rejected' },
    { label: 'Completed', value: 'Completed' },
  ];

  request = {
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
      quantity: 2,
      price: 3936.0,
      imageUrl: 'https://placehold.co/64x64',
    },
    replacement: {
      productName: 'Dark Grey Melamine Laminated Marine Plywood',
      specs: "4' x 8', 6mm, Double Faced",
      quantity: 2,
      price: 3800.0,
      imageUrl: 'https://placehold.co/64x64',
    },
    issue: {
      reason: 'Damaged Item',
      description: 'Item arrived damaged. cannot be use anymore.',
      images: [null, null],
    },
    refund: {
      refundAmount: 3936.0,
      exchangeAmount: 3800.0,
      eWalletAmount: 3800.0,
      originalMethod: 'Credit/Debit Card',
      refundMethod: 'Credit/Debit Card',
    },
  };

  ngOnInit() {
    this.titleService.setTitle(`Exchange Details | ${this.brandThemeService.companyName()}`);
    this.exchangeId = this.route.snapshot.paramMap.get('exchange_id');
    this.selectedStatus = 'Ongoing';
    this.approveExchangeAmount = this.request.refund.refundAmount;
  }

  onApprove() {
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
      detail: `Exchange request has been approved successfully.`,
      life: 4000,
    });
  }

  confirmReject() {
    this.selectedStatus = 'Rejected';
    this.showRejectDialog = false;
    this.messageService.add({
      severity: 'error',
      summary: 'Request Rejected',
      detail: 'The exchange request has been rejected and the customer has been notified.',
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
        this.router.navigate(['requests/exchange']);
      },
    });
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
}
