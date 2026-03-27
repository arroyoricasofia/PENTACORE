import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { TextareaModule } from 'primeng/textarea';
import { ToastModule } from 'primeng/toast';
import { MessageService, ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';

@Component({
  selector: 'app-customer-details-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    TableModule,
    TextareaModule,
    ToastModule,
    ConfirmDialogModule,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './customer-details-page.html',
  styleUrl: './customer-details-page.scss',
})
export class CustomerDetailsPage implements OnInit {
  private titleService = inject(Title);

  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);

  customerId: string | null = null;
  isEditingNote = false;
  originalNote = '';

  // Mock data — replace with real API call using customerId
  customer = {
    id: '10098765001',
    name: 'Juan Dela Cruz',
    type: 'Registered' as 'Registered' | 'Guest',
    companyName: 'ABC Constructions',
    email: 'juandelacruz@gmail.com',
    lastOnline: 'January 6, 2026 1:32 PM',
    facebook: 'ABC Constructions',
    linkedin: 'ABC Constructions',
    website: 'abcconstructions.com',
    note: '',
    noteMeta: 'Note by: Employee B on January 5, 2026',
    orders: [
      { orderId: '001-9876546-8765421', orderDate: '', total: 10000, status: 'Delivered' },
      { orderId: '002-9876553-8765442', orderDate: '', total: 21000, status: 'Delivered' },
      { orderId: '003-9876523-8765432', orderDate: '', total: 15050, status: 'Delivered' },
      { orderId: '004-9876543-8765476', orderDate: '', total: 15050, status: 'Delivered' },
      { orderId: '004-9876543-8765476', orderDate: '', total: 10000, status: 'Delivered' },
      { orderId: '005-9876543-8765476', orderDate: '', total: 10000, status: 'Delivered' },
      { orderId: '006-9876543-8765476', orderDate: '', total: 15050, status: 'Delivered' },
      { orderId: '007-9876543-8765476', orderDate: '', total: 15050, status: 'Delivered' },
      { orderId: '008-9876543-8765476', orderDate: '', total: 21000, status: 'Delivered' },
    ],
  };

  ngOnInit() {
    this.titleService.setTitle('Customer Details | Pentacore');
    this.customerId = this.route.snapshot.paramMap.get('customer_id');
  }

  editNote() {
    this.originalNote = this.customer.note;
    this.isEditingNote = true;
  }

  cancelNote() {
    this.customer.note = this.originalNote;
    this.isEditingNote = false;
  }

  saveNote() {
    this.isEditingNote = false;
    this.messageService.add({
      severity: 'success',
      summary: 'Note Saved',
      detail: 'Employee note has been updated successfully.',
      life: 4000,
    });
  }

  viewOrder(orderId: string) {
    alert(`Viewing order: ${orderId}`);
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
      accept: () => this.router.navigate(['customers']),
    });
  }
}
