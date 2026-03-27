import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { AutoCompleteCompleteEvent, AutoCompleteModule } from 'primeng/autocomplete';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';
import { TableModule } from 'primeng/table';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { ConfirmationService, MessageService } from 'primeng/api';
import { CreateCustomer } from '../../../customers/components/create-customer/create-customer';
import { SelectedItem, SelectItems } from '../select-items/select-items';

interface QuotationItem {
  qty: number | null;
  unit: string;
  description: string;
  less: number | null;
  unitPrice: number | null;
  discountPrice: number | null;
  companyPrice: number | null;
  totalDiscount: number | null;
}

@Component({
  selector: 'app-create-quotation-page',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    ButtonModule,
    InputTextModule,
    AutoCompleteModule,
    InputGroupModule,
    InputGroupAddonModule,
    SelectModule,
    DatePickerModule,
    TableModule,
    ConfirmDialogModule,
    ToastModule,
    CreateCustomer,
    SelectItems,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './create-quotation-page.html',
  styleUrl: './create-quotation-page.scss',
})
export class CreateQuotationPage implements OnInit {
  private titleService = inject(Title);

  ngOnInit(): void {
    this.titleService.setTitle('Create Quotation | Pentacore');
  }

  private fb = inject(FormBuilder);
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

  showCreateCustomerDialog = false;
  showItemsDialog = false;

  form: FormGroup = this.fb.group({
    date: [null, Validators.required],
    salesManager: ['', Validators.required],
    customerProfile: [''],
    companyName: ['', Validators.required],
    clientName: ['', Validators.required],
    contactNo: ['', [Validators.required, Validators.pattern(/^[0-9]{10,11}$/)]],
    address: ['', Validators.required],
    facebook: [''],
    linkedin: [''],
    website: [''],
    city: [null, Validators.required],
    province: [null, Validators.required],
    deliveryCharge: [0],
  });

  items: QuotationItem[] = [];

  customerSuggestions: string[] = [];
  cityOptions = ['Mandaluyong', 'Makati', 'Quezon City', 'Manila', 'Pasig'];
  provinceOptions = ['Metro Manila', 'Cebu', 'Davao', 'Laguna', 'Cavite'];
  salesManagerOptions = ['John Smith', 'Maria Santos', 'Carlos Reyes', 'Anna Cruz', 'Robert Lim'];

  isInvalid(field: string): boolean {
    const c = this.form.get(field);
    return !!(c && c.invalid && c.touched);
  }

  getError(field: string): string {
    const c = this.form.get(field);
    if (!c || !c.errors || !c.touched) return '';
    if (c.errors['required']) return 'This field is required.';
    if (c.errors['pattern']) {
      if (field === 'contactNo') return 'Enter a valid 10-11 digit number.';
    }
    return 'Invalid value.';
  }

  searchCustomer(event: AutoCompleteCompleteEvent) {
    const mockCustomers = ['Juan Dela Cruz', 'Kim Santos', 'Maria Reyes'];
    this.customerSuggestions = mockCustomers.filter(c =>
      c.toLowerCase().includes(event.query.toLowerCase())
    );
  }
  onItemAdded(item: SelectedItem) {
    this.items = [
      ...this.items,
      {
        qty: item.qty,
        unit: '',
        description: item.description,
        less: null,
        unitPrice: item.unitPrice,
        discountPrice: null,
        companyPrice: null,
        totalDiscount: null,
      },
    ];
  }

  removeItem(index: number) {
    this.items = this.items.filter((_, i) => i !== index);
  }

  getRowTotal(item: QuotationItem): number {
    const qty = item.qty ?? 0;
    const price = item.unitPrice ?? 0;
    const discount = item.discountPrice ?? 0;
    return qty * (price - discount);
  }

  get subtotal(): number {
    return this.items.reduce((sum, item) => sum + this.getRowTotal(item), 0);
  }

  get totalDiscount(): number {
    return this.items.reduce((sum, item) => {
      return sum + (item.qty ?? 0) * (item.discountPrice ?? 0);
    }, 0);
  }

  get vat(): number {
    return this.subtotal * 0.12;
  }

  get grandTotal(): number {
    const delivery = Number(this.form.get('deliveryCharge')?.value) || 0;
    return this.subtotal + this.vat + delivery;
  }

  onCreateCustomer() {
    alert('Open Create New Customer Profile Modal');
  }

  onChangeFulfillment() {
    alert('Open Fulfillment Method options');
  }

  onBack() {
    this.confirmationService.confirm({
      message: 'Are you sure you want to go back? All entered information will be lost.',
      header: 'Leave this page?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, go back',
      rejectLabel: 'Stay',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => this.router.navigate(['orders']),
    });
  }

  onCancel() {
    this.confirmationService.confirm({
      message: 'Are you sure you want to cancel? All entered information will be lost.',
      header: 'Discard Changes?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, discard',
      rejectLabel: 'Keep editing',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => this.router.navigate(['orders']),
    });
  }

  onCreateQuotation() {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.messageService.add({
        severity: 'error',
        summary: 'Validation Error',
        detail: 'Please fill in all required fields.',
        life: 4000,
      });
      return;
    }
    this.messageService.add({
      severity: 'success',
      summary: 'Quotation Created',
      detail: 'The quotation has been created successfully.',
      life: 4000,
    });
  }
}
