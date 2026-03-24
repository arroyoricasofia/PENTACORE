import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService, MessageService } from 'primeng/api';
import { InputNumberModule } from 'primeng/inputnumber';
import { SupplierApiService } from '../../../../suppliers/services/supplier-api';
import { CreateSupplierRequestRaw, UpdateSupplierRequest } from '@pentacore/validators';
import { Supplier, Country, Psgc, PsgcCityMunicipality } from '@pentacore/models';
import { ToastModule } from 'primeng/toast';
import { SelectModule } from 'primeng/select';
import { finalize } from 'rxjs';
import { AddressApiService } from '../../../../../shared/services/address-api';
import { AuthService } from '../../../../../core/services/auth-service';
import { HttpErrorResponse } from '@angular/common/http';

@Component({
  selector: 'app-create-suppliers-page',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ButtonModule,
    InputTextModule,
    ConfirmDialogModule,
    InputNumberModule,
    ToastModule,
    SelectModule,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './create-suppliers-page.html',
  styleUrl: './create-suppliers-page.scss',
})
export class CreateSuppliersPage implements OnInit {
  private titleService = inject(Title);

  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private supplierApi = inject(SupplierApiService);
  private addressApi = inject(AddressApiService);
  private authService = inject(AuthService);

  isEditMode = false;
  supplierId: string | null = null;
  isSubmitting = false;
  isLoading = false;

  countries: Country[] = [];
  provinces: Psgc[] = [];
  cities: PsgcCityMunicipality[] = [];
  barangays: Psgc[] = [];

  supplierForm!: FormGroup;

  ngOnInit(): void {
    this.titleService.setTitle('Create Supplier | Pentacore');
    this.supplierId = this.route.snapshot.queryParamMap.get('id');
    this.isEditMode = this.route.snapshot.queryParamMap.get('mode') === 'edit';

    this.supplierForm = this.fb.group({
      name: ['', Validators.required],
      phone_number: [null, Validators.required],
      email: ['', Validators.email],
      address: this.fb.group({
        addressLine: [''],
        country: [null],
        province: [null],
        city: [null],
        barangay: [null],
      }),
    });

    this.loadCountries();
    this.loadProvinces();

    if (this.isEditMode && this.supplierId) {
      this.loadSupplier();
    }
  }

  loadSupplier(): void {
    this.isLoading = true;
    this.supplierApi.get(this.supplierId!)
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe({
      next: (supplier: Supplier) => {
        this.supplierForm.patchValue({
          name: supplier.name,
          phone_number: supplier.phoneNumber,
          email: supplier.email,
          ...(supplier.address ? {
            address: {
              addressLine: supplier.address.street ?? '',
              country: supplier.address.countryId ?? null,
              province: supplier.address.province 
                ? { name: supplier.address.province } 
                : null,
              city: supplier.address.cityMunicipality 
                ? { name: supplier.address.cityMunicipality } 
                : null,
              barangay: (supplier.address as unknown as { barangay?: string }).barangay
                ? { name: (supplier.address as unknown as { barangay?: string }).barangay }
                : null,
            },
          } : {}),
        });
      },
      error: () => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to load supplier details.' });
      }
    });
  }

  loadCountries(): void {
    this.addressApi.getCountries().subscribe({
      next: (countries) => (this.countries = countries),
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load countries.',
        });
      },
    });
  }

  loadProvinces(): void {
    this.addressApi.getProvinces().subscribe((p) => (this.provinces = p));
  }

  onProvinceChange(): void {
    const province = this.supplierForm.get('address.province')?.value;
    this.supplierForm.get('address.city')?.reset();
    this.supplierForm.get('address.barangay')?.reset();
    this.cities = [];
    this.barangays = [];
    if (province?.code) {
      this.addressApi.getCitiesMunicipalities(province.code).subscribe((c) => (this.cities = c));
    }
  }

  onCityChange(): void {
    const city = this.supplierForm.get('address.city')?.value;
    this.supplierForm.get('address.barangay')?.reset();
    this.barangays = [];
    if (city?.code) {
      this.addressApi.getBarangays(city.code).subscribe((b) => (this.barangays = b));
    }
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
    
    // Address Validation: All-or-nothing logic for required address fields
    const hasAddressInput = !!(addr?.addressLine || addr?.country || addr?.province || addr?.city);
    const isAddressComplete = !!(addr?.addressLine && addr?.country && addr?.province && addr?.city && currentUser?.id);

    if (hasAddressInput && !isAddressComplete) {
      this.isSubmitting = false;
      this.messageService.add({
        severity: 'warn',
        summary: 'Incomplete Address',
        detail: 'Please complete all required address fields (Country, Province, City, and Address Line) or leave them all empty.',
      });
      return;
    }

    const commonPayload: CreateSupplierRequestRaw = {
      name: formValue.name,
      email: formValue.email || undefined,
      phone_number: formValue.phone_number?.toString(),
      address: isAddressComplete ? {
        userId: currentUser!.id,
        addressLine: addr.addressLine as string,
        countryId: typeof addr.country === 'object' ? Number(addr.country.id) : Number(addr.country),
        province: typeof addr.province === 'object' ? (addr.province.name as string) : (addr.province as string),
        provinceCode: typeof addr.province === 'object' ? (addr.province.code as string) : undefined,
        cityMunicipality: typeof addr.city === 'object' ? (addr.city.name as string) : (addr.city as string),
        cityMunicipalityCode: typeof addr.city === 'object' ? (addr.city.code as string) : undefined,
        barangay: typeof addr.barangay === 'object' ? (addr.barangay.name as string) : (addr.barangay || undefined),
        barangayCode: typeof addr.barangay === 'object' ? (addr.barangay.code as string) : undefined,
      } : undefined,
    };

    if (this.isEditMode && this.supplierId) {
      this.supplierApi.update(this.supplierId, commonPayload as unknown as UpdateSupplierRequest)
        .pipe(finalize(() => (this.isSubmitting = false)))
        .subscribe({
          next: (res) => {
            if (res && res.id) {
              this.router.navigate(['/receiving/suppliers'], { queryParams: { toast: 'updated' } });
            }
          },
          error: (err: HttpErrorResponse) => {
            console.error('Supplier update failed:', err.error);
            this.handleApiError(err, 'update');
          }
        });
    } else {
      this.supplierApi.create(commonPayload)
        .pipe(finalize(() => (this.isSubmitting = false)))
        .subscribe({
          next: (res) => {
            if (res && res.id) {
              this.router.navigate(['/receiving/suppliers'], { queryParams: { toast: 'created' } });
            }
          },
          error: (err: HttpErrorResponse) => {
            console.error('Supplier creation failed:', err.error);
            this.handleApiError(err, 'create');
          }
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
