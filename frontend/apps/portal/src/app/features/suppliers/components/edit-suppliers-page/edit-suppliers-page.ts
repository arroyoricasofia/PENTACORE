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
import { SkeletonModule } from 'primeng/skeleton';
import { SupplierApiService } from '../../services/supplier-api';
import { UpdateSupplierRequest } from '@pentacore/validators';
import { Address, PurchaseOrderType } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import { phoneNumberValidator } from '../../../../shared/validators/phone.validator';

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
    SkeletonModule,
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
  supplierName = '';
  apiError: string | null = null;
  supplierForm!: FormGroup;
  isLoading = true;
  isSubmitting = false;

  readonly purchaseTypeOptions = [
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

  private addressGroupValidator = (control: AbstractControl): ValidationErrors | null => {
    const city = control.get('city')?.value?.trim();
    const addressLine = control.get('addressLine')?.value?.trim();
    const province = control.get('province')?.value?.trim();
    const hasAny = !!(city || addressLine || province);

    if (!hasAny) {
      return null;
    }

    const errors: ValidationErrors = {};
    if (!city) {
      errors['cityRequired'] = true;
    }
    if (!addressLine) {
      errors['addressLineRequired'] = true;
    }
    return Object.keys(errors).length > 0 ? errors : null;
  };

  ngOnInit(): void {
    this.titleService.setTitle(`Edit Supplier | ${this.brandThemeService.companyName()}`);

    this.supplierId =
      this.route.snapshot?.paramMap?.get('supplier_id') ??
      this.route.snapshot?.paramMap?.get('id') ??
      this.route.snapshot?.queryParamMap?.get('id') ??
      '';

    this.initForm();

    if (!this.supplierId) {
      this.apiError = 'Supplier ID not found in route parameters.';
      this.isLoading = false;
      this.cdr.detectChanges();
      return;
    }

    this.loadSupplier(this.supplierId);
  }

  private initForm(): void {
    this.supplierForm = this.fb.group(
      {
        name: ['', Validators.required],
        type: [PurchaseOrderType.GENERAL_PURCHASE, Validators.required],
        phone: ['', [phoneNumberValidator()]],
        email: ['', [Validators.email]],
        address: this.fb.group(
          {
            country: ['Philippines'],
            province: [''],
            city: [''],
            addressLine: [''],
          },
          { validators: [this.addressGroupValidator] }
        ),
      },
      { validators: [this.contactValidator] }
    );
  }

  private normalizePurchaseType(type: unknown): PurchaseOrderType {
    if (type === PurchaseOrderType.BACKORDER || type === 'Backorder' || type === 'BACKORDER') {
      return PurchaseOrderType.BACKORDER;
    }
    return PurchaseOrderType.GENERAL_PURCHASE;
  }

  private loadSupplier(id: string): void {
    this.isLoading = true;
    this.apiError = null;

    this.supplierApi.get(id).subscribe({
      next: supplier => {
        this.supplierName = supplier.name || '';
        this.titleService.setTitle(`Edit ${supplier.name} | ${this.brandThemeService.companyName()}`);

        this.supplierForm.patchValue({
          name: supplier.name,
          type: this.normalizePurchaseType(
            supplier.purchaseType ?? (supplier as unknown as { purchase_type?: unknown }).purchase_type
          ),
          phone:
            supplier.phoneNumber ??
            (supplier as unknown as { phone_number?: string }).phone_number ??
            '',
          email: supplier.email ?? '',
        });

        if (supplier.address) {
          this.prepopulateAddress(supplier.address);
        }

        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err: HttpErrorResponse) => {
        this.isLoading = false;
        const msg =
          typeof err.error?.message === 'string'
            ? err.error.message
            : typeof err.error === 'string'
              ? err.error
              : 'Failed to load supplier details.';
        this.apiError = msg;
        this.cdr.detectChanges();
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: msg,
        });
      },
    });
  }

  private prepopulateAddress(address: Address | Record<string, unknown>): void {
    if (!address) return;
    const addressGroup = this.supplierForm.get('address') as FormGroup;
    const addr = address as Record<string, unknown>;
    const countryVal = addr['country'];
    const countryObj =
      typeof countryVal === 'object' && countryVal !== null
        ? (countryVal as { name?: string })
        : undefined;
    const countryName =
      countryObj?.name ??
      (typeof addr['country_name'] === 'string' ? addr['country_name'] : undefined) ??
      (typeof countryVal === 'string' ? countryVal : undefined) ??
      'Philippines';
    const provinceName = (addr['province'] ?? addr['province_name'] ?? '') as string;
    const cityName =
      (addr['cityMunicipality'] ?? addr['city_municipality'] ?? addr['city'] ?? '') as string;
    const streetValue =
      (addr['addressLine'] ?? addr['address_line'] ?? addr['street'] ?? '') as string;

    addressGroup.patchValue({
      country: countryName,
      province: provinceName,
      city: cityName,
      addressLine: streetValue,
    });
  }

  isPhoneInvalid(): boolean {
    const c = this.supplierForm.get('phone');
    return !!(c && c.invalid && (c.touched || this.isSubmitting));
  }

  hasContactError(): boolean {
    const touched =
      this.supplierForm.get('email')?.touched || this.supplierForm.get('phone')?.touched;
    return !!(
      this.supplierForm.hasError('atLeastOneContactRequired') &&
      (touched || this.isSubmitting)
    );
  }

  hasCityError(): boolean {
    const cityCtrl = this.supplierForm.get('address.city');
    const addrGroup = this.supplierForm.get('address');
    return !!(
      (cityCtrl?.invalid || addrGroup?.hasError('cityRequired')) &&
      (cityCtrl?.touched || this.isSubmitting)
    );
  }

  hasAddressLineError(): boolean {
    const lineCtrl = this.supplierForm.get('address.addressLine');
    const addrGroup = this.supplierForm.get('address');
    return !!(
      (lineCtrl?.invalid || addrGroup?.hasError('addressLineRequired')) &&
      (lineCtrl?.touched || this.isSubmitting)
    );
  }

  onSubmit(): void {
    if (this.supplierForm.invalid) {
      this.supplierForm.markAllAsTouched();
      return;
    }

    this.isSubmitting = true;
    const formValue = this.supplierForm.value;
    const addr = formValue.address;
    const hasAddress = !!(addr?.city?.trim() || addr?.addressLine?.trim() || addr?.province?.trim());

    const payload: Partial<UpdateSupplierRequest> & { phone_number?: string } = {
      name: formValue.name.trim(),
      type: formValue.type,
      email: formValue.email?.trim() || undefined,
      phoneNumber: formValue.phone?.trim() || undefined,
      phone_number: formValue.phone?.trim() || undefined,
    };

    if (hasAddress) {
      payload.address = {
        userId: this.authService.currentUser()?.id || '00000000-0000-0000-0000-000000000000',
        countryId: 1,
        cityMunicipality: addr.city.trim(),
        province: addr.province?.trim() || undefined,
        addressLine: addr.addressLine.trim(),
      };
    }

    this.supplierApi.update(this.supplierId, payload as unknown as UpdateSupplierRequest).subscribe({
      next: () => {
        const returnTarget = this.supplierId ? ['/suppliers', this.supplierId] : ['/suppliers'];
        this.router.navigate(returnTarget, { queryParams: { toast: 'updated' } });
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
    const returnTarget = this.supplierId ? ['/suppliers', this.supplierId] : ['/suppliers'];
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
          this.router.navigate(returnTarget);
        },
      });
    } else {
      this.router.navigate(returnTarget);
    }
  }
}
