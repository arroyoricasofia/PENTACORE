import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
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
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService, MessageService } from 'primeng/api';
import { TextareaModule } from 'primeng/textarea';
import { ToastModule } from 'primeng/toast';
import { SelectModule } from 'primeng/select';
import { SupplierApiService } from '../../services/supplier-api';
import { UpdateSupplierRequest } from '@pentacore/validators';
import { PurchaseOrderType } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import { finalize } from 'rxjs';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-edit-suppliers-page',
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
  providers: [MessageService, ConfirmationService],
  templateUrl: './edit-suppliers-page.html',
  styleUrl: './edit-suppliers-page.scss',
})
export class EditSuppliersPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private cdr = inject(ChangeDetectorRef);

  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private supplierApi = inject(SupplierApiService);
  private authService = inject(AuthService);

  supplierId = '';
  supplierForm!: FormGroup;
  isLoading = true;
  isSubmitting = false;

  purchaseTypeOptions = [
    { label: 'General Purchase', value: PurchaseOrderType.GENERAL_PURCHASE },
    { label: 'Backorder', value: PurchaseOrderType.BACKORDER },
  ];

  private contactValidator = (control: AbstractControl): ValidationErrors | null => {
    const email = control.get('email')?.value;
    const phone = control.get('phone')?.value;
    const hasEmail = typeof email === 'string' && email.trim().length > 0;
    const hasPhone = typeof phone === 'string' && phone.trim().length > 0;
    return hasEmail || hasPhone ? null : { atLeastOneContactRequired: true };
  };

  ngOnInit(): void {
    this.titleService.setTitle(`Edit Supplier | ${this.brandThemeService.companyName()}`);

    this.supplierId =
      this.route.snapshot?.paramMap?.get('supplier_id') ??
      this.route.snapshot?.paramMap?.get('id') ??
      this.route.snapshot?.queryParamMap?.get('id') ??
      '';

    this.supplierForm = this.fb.group(
      {
        name: ['', Validators.required],
        type: [PurchaseOrderType.GENERAL_PURCHASE, Validators.required],
        phone: [''],
        email: ['', [Validators.email]],
        address: this.fb.group({
          country: ['Philippines', Validators.required],
          province: ['', Validators.required],
          city: ['', Validators.required],
          addressLine: ['', Validators.required],
        }),
      },
      { validators: [this.contactValidator] }
    );

    if (!this.supplierId) {
      this.isLoading = false;
      this.cdr.detectChanges();
      return;
    }

    this.loadSupplier(this.supplierId);
  }

  private loadSupplier(id: string): void {
    this.supplierApi
      .get(id)
      .pipe(
        finalize(() => {
          if (this.isLoading) {
            this.isLoading = false;
            this.cdr.detectChanges();
          }
        })
      )
      .subscribe({
        next: supplier => {
          this.supplierForm.patchValue({
            name: supplier.name,
            type: supplier.purchaseType ?? (supplier as unknown as { purchase_type?: PurchaseOrderType }).purchase_type ?? PurchaseOrderType.GENERAL_PURCHASE,
            phone: supplier.phoneNumber ?? (supplier as unknown as { phone_number?: string }).phone_number ?? '',
            email: supplier.email ?? '',
          });

          if (supplier.address) {
            this.prepopulateAddress(supplier.address);
          } else {
            this.isLoading = false;
            this.cdr.detectChanges();
          }
        },
        error: () => {
          this.isLoading = false;
          this.cdr.detectChanges();
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to load supplier details.',
          });
        },
      });
  }

  private prepopulateAddress(address: {
    countryId?: number | null;
    country?: { name?: string } | null;
    province?: string | null;
    provinceCode?: string | null;
    cityMunicipality?: string | null;
    cityMunicipalityCode?: string | null;
    street?: string | null;
    addressLine?: string | null;
  }): void {
    const addressGroup = this.supplierForm.get('address') as FormGroup;
    const countryName = address.country?.name ?? 'Philippines';
    const provinceName = address.province ?? '';
    const cityName = address.cityMunicipality ?? '';
    const streetValue = address.addressLine || address.street || '';

    addressGroup.patchValue({
      country: countryName,
      province: provinceName,
      city: cityName,
      addressLine: streetValue,
    });

    this.isLoading = false;
    this.cdr.detectChanges();
  }

  onSubmit(): void {
    if (this.supplierForm.invalid) {
      this.supplierForm.markAllAsTouched();
      return;
    }

    this.isSubmitting = true;
    const formValue = this.supplierForm.value;

    const addr = formValue.address;
    const payload = {
      name: formValue.name,
      type: formValue.type,
      email: formValue.email || undefined,
      phoneNumber: formValue.phone || undefined,
      phone_number: formValue.phone || undefined,
      address: {
        userId: this.authService.currentUser()?.id ?? '',
        countryId: 1,
        cityMunicipality: addr.city,
        province: addr.province,
        addressLine: addr.addressLine,
      },
    } as unknown as UpdateSupplierRequest;

    this.supplierApi.update(this.supplierId, payload).subscribe({
      next: () => {
        this.router.navigate(['/suppliers'], { queryParams: { toast: 'updated' } });
      },
      error: (err: HttpErrorResponse) => {
        this.isSubmitting = false;

        let detail = 'Failed to update supplier.';
        if (err.error?.errors && Array.isArray(err.error.errors)) {
          detail = err.error.errors
            .map((e: { message?: string }) => e.message ?? JSON.stringify(e))
            .join('. ');
        } else if (typeof err.error?.message === 'string') {
          detail = err.error.message;
        } else if (typeof err.error === 'string') {
          detail = err.error;
        }

        this.messageService.add({
          severity: 'error',
          summary: 'Validation Error',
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
