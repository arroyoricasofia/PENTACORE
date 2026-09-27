import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService, MessageService } from 'primeng/api';
import { TextareaModule } from 'primeng/textarea';
import { SelectModule } from 'primeng/select';
import { SupplierApiService } from '../../services/supplier-api';
import { CreateSupplierRequestRaw } from '@pentacore/validators';
import { PurchaseOrderType, Supplier } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';
import {ToastModule} from 'primeng/toast';
import { phoneNumberValidator } from '../../../../shared/validators/phone.validator';

@Component({
  selector: 'app-create-suppliers-page',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ButtonModule,
    InputTextModule,
    TextareaModule,
    SelectModule,
    ConfirmDialogModule,
    ToastModule,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './create-suppliers-page.html',
  styleUrl: './create-suppliers-page.scss',
})
export class CreateSuppliersPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);

  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private supplierApi = inject(SupplierApiService);
  private authService = inject(AuthService);

  supplierForm!: FormGroup;
  isSubmitting = false;

  purchaseTypeOptions = [
    {label: 'General Purchase', value: PurchaseOrderType.GENERAL_PURCHASE},
    {label: 'Backorder', value: PurchaseOrderType.BACKORDER},
  ];

  private contactValidator = (control: AbstractControl): ValidationErrors | null => {
    const email = control.get('email')?.value;
    const phone = control.get('phone')?.value;
    const hasEmail = typeof email === 'string' && email.trim().length > 0;
    const hasPhone = typeof phone === 'string' && phone.trim().length > 0;
    return hasEmail || hasPhone ? null : {atLeastOneContactRequired: true};
  };

  ngOnInit(): void {
    this.titleService.setTitle(`Create Supplier | ${this.brandThemeService.companyName()}`);

    this.supplierForm = this.fb.group(
      {
        name: ['', Validators.required],
        type: [PurchaseOrderType.GENERAL_PURCHASE, Validators.required],
        phone: ['', [phoneNumberValidator()]],
        email: ['', [Validators.email]],
        address: this.fb.group({
          country: ['Philippines', Validators.required],
          province: [''],
          city: ['', Validators.required],
          addressLine: ['', Validators.required],
        }),
      },
      {validators: [this.contactValidator]}
    );
  }

  isPhoneInvalid(): boolean {
    const c = this.supplierForm.get('phone');
    return !!(c && c.invalid && (c.touched || this.isSubmitting));
  }

  onSubmit(): void {
    if (this.supplierForm.invalid) {
      this.supplierForm.markAllAsTouched();
      return;
    }

    this.isSubmitting = true;
    const formValue = this.supplierForm.value;

    const addr = formValue.address;

    const payload: CreateSupplierRequestRaw = {
      name: formValue.name,
      type: formValue.type,
      email: formValue.email || undefined,
      phone_number: formValue.phone || undefined,
      address: {
        userId: this.authService.currentUser()?.id ?? '',
        countryId: 1,
        cityMunicipality: addr.city,
        province: addr.province || undefined,
        addressLine: addr.addressLine,
      },
    };

    this.supplierApi.create(payload).subscribe({
      next: (res: Supplier | { data: Supplier }) => {
        const supplierId = 'data' in res && res.data ? res.data.id : (res as Supplier)?.id;
        if (supplierId) {
          this.router.navigate(['/suppliers', supplierId], { queryParams: { toast: 'created' } });
        } else {
          this.router.navigate(['/suppliers'], { queryParams: { toast: 'created' } });
        }
      },
      error: (err: HttpErrorResponse) => {
        this.isSubmitting = false;
        const detail =
          typeof err.error?.message === 'string'
            ? err.error.message
            : typeof err.error === 'string'
              ? err.error
              : 'Failed to create supplier.';
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail,
        });
      },
    });
  }

  onCancel(): void {
    if (this.supplierForm.dirty) {
      this.confirmationService.confirm({
        message: 'Are you sure you want to cancel? All unsaved changes will be lost.',
        header: 'Discard Changes',
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: 'Yes, discard',
        rejectLabel: 'Keep editing',
        acceptButtonStyleClass: 'p-button-danger',
        rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
        accept: () => {
          this.router.navigate(['/suppliers']);
        },
      });
    } else {
      this.router.navigate(['/suppliers']);
    }
  }
}
