import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService, MessageService } from 'primeng/api';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { SupplierApiService } from '../../../../suppliers/services/supplier-api';
import { CreateSupplierRequestRaw, UpdateSupplierRequest } from '@pentacore/validators';
import { PurchaseOrderType, Supplier } from '@pentacore/models';
import { ToastModule } from 'primeng/toast';
import { finalize } from 'rxjs';
import { AuthService } from '../../../../../core/services/auth-service';
import { HttpErrorResponse } from '@angular/common/http';
import {BrandThemeService} from '../../../../../core/services/brand-theme.service';
import { phoneNumberValidator } from '../../../../../shared/validators/phone.validator';

@Component({
  selector: 'app-create-suppliers-page',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ButtonModule,
    InputTextModule,
    ConfirmDialogModule,
    InputNumberModule,
    SelectModule,
    ToastModule,
  ],
  providers: [MessageService],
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
  private route = inject(ActivatedRoute);
  private supplierApi = inject(SupplierApiService);
  private authService = inject(AuthService);

  isEditMode = false;
  supplierId: string | null = null;
  isSubmitting = false;
  isLoading = false;

  supplierForm!: FormGroup;

  purchaseTypeOptions = [
    { label: 'General Purchase', value: PurchaseOrderType.GENERAL_PURCHASE },
    { label: 'Backorder', value: PurchaseOrderType.BACKORDER },
  ];

  private contactValidator = (control: AbstractControl): ValidationErrors | null => {
    const email = control.get('email')?.value;
    const phone = control.get('phone_number')?.value;
    const hasEmail = typeof email === 'string' && email.trim().length > 0;
    const hasPhone =
      (typeof phone === 'string' && phone.trim().length > 0) ||
      (typeof phone === 'number' && !isNaN(phone));
    return hasEmail || hasPhone ? null : { atLeastOneContactRequired: true };
  };

  ngOnInit(): void {
    this.titleService.setTitle(`Create Supplier | ${this.brandThemeService.companyName()}`);
    this.supplierId = this.route.snapshot.queryParamMap.get('id');
    this.isEditMode = this.route.snapshot.queryParamMap.get('mode') === 'edit';

    this.supplierForm = this.fb.group(
      {
        name: ['', Validators.required],
        type: [PurchaseOrderType.GENERAL_PURCHASE, Validators.required],
        phone_number: ['', [phoneNumberValidator()]],
        email: ['', Validators.email],
        address: this.fb.group({
          addressLine: ['', Validators.required],
          country: ['Philippines', Validators.required],
          province: ['', Validators.required],
          city: ['', Validators.required],
        }),
      },
      { validators: [this.contactValidator] }
    );

    if (this.isEditMode && this.supplierId) {
      this.loadSupplier();
    }
  }

  loadSupplier(): void {
    this.isLoading = true;
    this.supplierApi
      .get(this.supplierId!)
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe({
        next: (supplier: Supplier) => {
          this.supplierForm.patchValue({
            name: supplier.name,
            type: supplier.purchaseType ?? PurchaseOrderType.GENERAL_PURCHASE,
            phone_number: supplier.phoneNumber,
            email: supplier.email,
          });

          if (supplier.address) {
            const addr = supplier.address;
            this.supplierForm.patchValue({
              address: {
                addressLine: addr.addressLine ?? addr.street ?? '',
                country: addr.country?.name ?? 'Philippines',
                province: addr.province ?? '',
                city: addr.cityMunicipality ?? '',
              },
            });
          }
        },
        error: () => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to load supplier details.',
          });
        },
      });
  }

  isPhoneInvalid(): boolean {
    const c = this.supplierForm.get('phone_number');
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
    const currentUser = this.authService.currentUser();

    const commonPayload: CreateSupplierRequestRaw = {
      name: formValue.name,
      type: formValue.type ?? PurchaseOrderType.GENERAL_PURCHASE,
      email: formValue.email || undefined,
      phone_number: formValue.phone_number ? String(formValue.phone_number).trim() : undefined,
      address: {
        userId: currentUser?.id ?? '',
        addressLine: (addr?.addressLine || '') as string,
        countryId: 1,
        province: addr?.province || '',
        cityMunicipality: addr?.city || '',
      },
    };

    if (this.isEditMode && this.supplierId) {
      this.supplierApi
        .update(this.supplierId, commonPayload as unknown as UpdateSupplierRequest)
        .pipe(finalize(() => (this.isSubmitting = false)))
        .subscribe({
          next: res => {
            if (res && res.id) {
              this.router.navigate(['/receiving/suppliers'], { queryParams: { toast: 'updated' } });
            }
          },
          error: (err: HttpErrorResponse) => {
            console.error('Supplier update failed:', err.error);
            this.handleApiError(err, 'update');
          },
        });
    } else {
      this.supplierApi
        .create(commonPayload)
        .pipe(finalize(() => (this.isSubmitting = false)))
        .subscribe({
          next: res => {
            if (res && res.id) {
              this.router.navigate(['/receiving/suppliers'], { queryParams: { toast: 'created' } });
            }
          },
          error: (err: HttpErrorResponse) => {
            console.error('Supplier creation failed:', err.error);
            this.handleApiError(err, 'create');
          },
        });
    }
  }

  private handleApiError(err: HttpErrorResponse, action: 'create' | 'update'): void {
    if (err.status === 400 || err.status === 422) {
      // AdonisJS/Zod error format: issues array
      const issues = err.error?.issues || err.error?.errors;
      if (Array.isArray(issues)) {
        issues.forEach((issue: { message?: string; path?: (string | number)[] }) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Validation Error',
            detail: issue.message || `${issue.path?.join(' ')} is invalid`,
          });
        });
      } else {
        this.messageService.add({
          severity: 'error',
          summary: 'Validation Error',
          detail: err.error?.message || `Failed to ${action} supplier. Please check the form.`,
        });
      }
    } else {
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: `Failed to ${action} supplier. Internal server error.`,
      });
    }
  }

  onCancel(): void {
    this.confirmationService.confirm({
      message: 'Are you sure you want to cancel? All unsaved changes will be lost.',
      header: 'Discard Changes',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, discard',
      rejectLabel: 'Keep editing',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.router.navigate(['/receiving/suppliers']);
      },
    });
  }
}
