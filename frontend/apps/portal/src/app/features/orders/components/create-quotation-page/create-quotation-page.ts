import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit, signal, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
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
import { FormArray } from '@angular/forms';
import { SearchGuestCustomerModal } from '../../../customers/components/search-guest-customer-modal/search-guest-customer-modal';
import { FulfillmentMethodModal, FulfillmentSelection } from '../fulfillment-method-modal/fulfillment-method-modal';
import { GuestCustomerIndexResponse, Warehouse, SupplyType, DeliveryMethod } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import { QuotationsApiService } from '../../services/quotations-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { QuotationCreateRequest } from '@pentacore/validators';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

interface QuotationItem {
  variationId: number;
  qty: number | null;
  description: string;
  unit: string;
  unitPrice: number | null;
  discountPrice: number | null;
  supply: SupplyType;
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
    SearchGuestCustomerModal,
    FulfillmentMethodModal,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './create-quotation-page.html',
  styleUrl: './create-quotation-page.scss',
})
export class CreateQuotationPage implements OnInit {
  private titleService = inject(Title);
  private guestApi = inject(WarehouseApiService); // just for naming conventions, using warehouseApi next
  private warehouseApi = inject(WarehouseApiService);
  private quotationsApi = inject(QuotationsApiService);
  private destroyRef = inject(DestroyRef);
  private route = inject(ActivatedRoute);
  
  warehouses = signal<Warehouse[]>([]);

  ngOnInit(): void {
    this.titleService.setTitle('Create Quotation | Pentacore');
    
    // Load warehouses on init
    this.warehouseApi.getAll()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(res => {
        this.warehouses.set(res);
      });

    // Check for auto-open query param
    const openSearch = this.route.snapshot.queryParamMap.get('openSearch');
    if (openSearch === 'true') {
      setTimeout(() => this.showSearchModal.set(true), 0);
    }
  }

  private fb = inject(FormBuilder);
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private auth = inject(AuthService);

  showCreateCustomerDialog = false;
  showItemsDialog = signal(false);
  showSearchModal = signal(false);
  showFulfillmentModal = signal(false);

  form: FormGroup = this.fb.group({
    customerProfile: ['', Validators.required],
    warehouseId: ['', Validators.required],
    clientName: ['', Validators.required],
    companyName: ['', Validators.required],
    contactNo: ['', [Validators.required, Validators.pattern(/^[0-9]{10,11}$/)]],
    address: ['', Validators.required],
    city: [null, Validators.required],
    province: [null, Validators.required],
    deliveryCharge: [0],
    shippingMethod: [DeliveryMethod.DELIVERY],
    socials: this.fb.array([]),
  });

  get socials(): FormArray {
    return this.form.get('socials') as FormArray;
  }

  addSocial() {
    this.socials.push(this.fb.group({
      siteName: [''],
      url: ['']
    }));
  }

  removeSocial(index: number) {
    this.socials.removeAt(index);
  }

  onCustomerSelected(customer: GuestCustomerIndexResponse) {
    this.form.patchValue({
      customerProfile: customer.id,
      clientName: `${customer.firstName} ${customer.lastName}`.trim(),
      companyName: '',
      contactNo: customer.contactNo,
    });
    
    this.onSearchModalHide();
  }

  onSearchModalHide() {
    this.showSearchModal.set(false);
  }

  items = signal<QuotationItem[]>([]);

  onFulfillmentSelected(selection: FulfillmentSelection) {
    if (selection.method === 'pickup') {
      this.form.patchValue({
        shippingMethod: DeliveryMethod.PICKUP,
        warehouseId: selection.id,
      });
    } else {
      this.form.patchValue({
        shippingMethod: DeliveryMethod.DELIVERY,
        address: selection.label,
      });
    }
    this.showFulfillmentModal.set(false);
  }

  onChangeFulfillment() {
    this.showFulfillmentModal.set(true);
  }

  customerSuggestions: string[] = [];
  cityOptions = ['Mandaluyong', 'Makati', 'Quezon City', 'Manila', 'Pasig'];
  provinceOptions = ['Metro Manila', 'Cebu', 'Davao', 'Laguna', 'Cavite'];
  salesManagerOptions = ['John Smith', 'Maria Santos', 'Carlos Reyes', 'Anna Cruz', 'Robert Lim'];

  get currentFormAddress(): { addressLine: string; cityMunicipality: string; province: string } | null {
    const val = this.form.value;
    if (!val.address && !val.city && !val.province) return null;
    return {
      addressLine: val.address || '',
      cityMunicipality: val.city || '',
      province: val.province || '',
    };
  }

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
    this.items.update(prev => [
      ...prev,
      {
        variationId: item.variationId,
        qty: item.qty,
        description: item.description,
        unit: 'pcs',
        unitPrice: item.unitPrice,
        discountPrice: 0,
        supply: item.supply,
      },
    ]);
  }

  removeItem(index: number) {
    this.items.update(prev => prev.filter((_, i) => i !== index));
  }

  getRowTotal(item: QuotationItem): number {
    const qty = item.qty ?? 0;
    const price = item.unitPrice ?? 0;
    const discount = item.discountPrice ?? 0;
    return qty * (price - discount);
  }

  getWarehouseName(id: string | null): string {
    if (!id) return 'Select Warehouse';
    return this.warehouses().find(w => w.id === id)?.name || 'Select Warehouse';
  }

  get subtotal(): number {
    return this.items().reduce((sum, item) => sum + this.getRowTotal(item), 0);
  }

  get totalDiscount(): number {
    return this.items().reduce((sum, item) => {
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
    this.showCreateCustomerDialog = true;
    this.showSearchModal.set(false);
  }


  onBack() {
    if (!this.form.dirty && this.items().length === 0) {
      this.router.navigate(['orders']);
      return;
    }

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
    if (!this.form.dirty && this.items().length === 0) {
      this.router.navigate(['orders']);
      return;
    }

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

    if (this.items().length === 0) {
       this.messageService.add({
        severity: 'error',
        summary: 'Validation Error',
        detail: 'Please add at least one item.',
        life: 4000,
      });
      return;
    }

    const val = this.form.value;
    const req: QuotationCreateRequest = {
      customerId: val.customerProfile,
      warehouseId: val.warehouseId,
      shippingAddress: `${val.address}, ${val.city}, ${val.province}`,
      billingAddress: `${val.address}, ${val.city}, ${val.province}`,
      customerPhone: val.contactNo,
      shippingMethod: val.shippingMethod,
      items: this.items().map(item => ({
        variationId: item.variationId,
        quantity: item.qty || 1,
        supply: item.supply,
        customPrice: item.unitPrice || 0
      }))
    };

    this.quotationsApi.store(req).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Quotation Created',
          detail: 'The quotation has been created successfully.',
          life: 4000,
        });
        setTimeout(() => {
          this.router.navigate(['orders']);
        }, 1500);
      },
      error: () => {
         this.messageService.add({
          severity: 'error',
          summary: 'Creation Failed',
          detail: 'Failed to create quotation. Please try again.',
          life: 4000,
        });
      }
    });
  }
}
