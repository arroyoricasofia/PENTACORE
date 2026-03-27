import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { ConfirmationService, MessageService } from 'primeng/api';

@Component({
  selector: 'app-quotation-details-page',
  standalone: true,
  imports: [CommonModule, ButtonModule, TableModule, ConfirmDialogModule, ToastModule],
  providers: [ConfirmationService, MessageService],
  templateUrl: './quotation-details-page.html',
  styleUrl: './quotation-details-page.scss',
})
export class QuotationDetailsPage implements OnInit {
  private titleService = inject(Title);

  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

  status = 'For Payment Review';

  orderId: string | null = null;

  items = [
    {
      qty: 2,
      unit: 'pcs',
      description: 'Oak Marine Plywood',
      less: 0,
      unitPrice: 1950,
      discountPrice: 0,
      companyPrice: 1800,
      totalDiscount: 0,
      total: 3900,
    },
  ];

  getStatusClass(status: string): string {
    switch (status) {
      case 'For Payment Review':
        return 'badge-warn';
      case 'Payment Confirmed':
        return 'badge-success';
      case 'Cancelled':
        return 'badge-danger';
      default:
        return '';
    }
  }

  ngOnInit() {
    this.titleService.setTitle('Quotation Details | Pentacore');
    this.orderId = this.route.snapshot.paramMap.get('order-id');
  }

  exportToCsv(): void {
    alert('Exporting order details to CSV...');
  }

  cancelOrder(): void {
    this.confirmationService.confirm({
      message: 'Are you sure you want to cancel this order? This action cannot be undone.',
      header: 'Cancel Order',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, cancel order',
      rejectLabel: 'No, keep it',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.status = 'Cancelled';
        this.messageService.add({
          severity: 'error',
          summary: 'Order Cancelled',
          detail: 'The order has been successfully cancelled.',
          life: 4000,
        });
      },
    });
  }

  confirmPayment(): void {
    this.status = 'Payment Confirmed';
    this.messageService.add({
      severity: 'success',
      summary: 'Payment Confirmed',
      detail: 'The payment has been confirmed successfully.',
      life: 4000,
    });
  }

  onBack() {
    this.confirmationService.confirm({
      message: 'Are you sure you want to go back?',
      header: 'Leave this page?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, go back',
      rejectLabel: 'Stay',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => this.router.navigate(['orders']),
    });
  }
}
