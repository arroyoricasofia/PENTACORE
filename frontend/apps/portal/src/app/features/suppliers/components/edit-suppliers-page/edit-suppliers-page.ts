import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService, MessageService } from 'primeng/api';
import { SelectModule } from 'primeng/select';
import { ToastModule } from 'primeng/toast';
import { SupplierApiService } from '../../services/supplier-api';
import { UpdateSupplierRequest } from '@pentacore/validators';
import { AddressApiService } from '../../../../shared/services/address-api';
import { AuthService } from '../../../../core/services/auth-service';
import { Country, Psgc, PsgcCityMunicipality } from '@pentacore/models';

@Component({
  selector: 'app-edit-suppliers-page',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ButtonModule,
    InputTextModule,
    ConfirmDialogModule,
    SelectModule,
    ToastModule,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './edit-suppliers-page.html',
  styleUrl: './edit-suppliers-page.scss',
})
export class EditSuppliersPage implements OnInit {
  private titleService = inject(Title);

  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private supplierApi = inject(SupplierApiService);
  private addressApi = inject(AddressApiService);
  private authService = inject(AuthService);

  supplierId = '';
  supplierForm!: FormGroup;
  isLoading = true;
  isSubmitting = false;

  countries: Country[] = [];
  provinces: Psgc[] = [];
  cities: PsgcCityMunicipality[] = [];

  ngOnInit(): void {
    this.titleService.setTitle('Edit Supplier | Pentacore');
    this.supplierId = this.route.snapshot.paramMap.get('supplier_id') ?? '';

    this.supplierForm = this.fb.group({
      name: ['', Validators.required],
      phone: [''],
      email: ['', [Validators.email]],
      address: this.fb.group({
        country: [{ value: null, disabled: false }],
        province: [{ value: null, disabled: true }],
        city: [{ value: null, disabled: true }],
        addressLine: [''],
      }),
    });

    this.supplierForm.get('address')?.valueChanges.subscribe((addr) => {
      const hasValue = addr.country || addr.city || addr.province || addr.addressLine;
      const addrGroup = this.supplierForm.get('address') as FormGroup;

      for (const key of Object.keys(addrGroup.controls)) {
        const control = addrGroup.get(key);
        if (hasValue) {
          control?.setValidators(Validators.required);
        } else {
          control?.clearValidators();
        }
        control?.updateValueAndValidity({ emitEvent: false });
      }
    });

    if (!this.supplierId) {
      this.isLoading = false;
      return;
    }

    this.loadCountries();
    this.loadSupplier(this.supplierId);
  }

  private loadCountries(): void {
    this.addressApi.getCountries().subscribe({
      next: (data: Country[]) => (this.countries = data),
      error: (err: unknown) => console.error('Failed to load countries', err),
    });
  }

  private loadSupplier(id: string): void {
    this.supplierApi.get(id).subscribe({
      next: (supplier) => {
        this.supplierForm.patchValue({
          name: supplier.name,
          phone: supplier.phoneNumber ?? '',
          email: supplier.email ?? '',
        });

        if (supplier.address) {
          this.prepopulateAddress(supplier.address);
        } else {
          this.isLoading = false;
        }
      },
      error: () => {
        this.isLoading = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load supplier details.',
        });
      },
    });
  }

  private prepopulateAddress(address: {
    countryId: number;
    province: string | null;
    cityMunicipality: string | null;
    street: string | null;
  }): void {
    const addressGroup = this.supplierForm.get('address') as FormGroup;

    // Set country
    addressGroup.patchValue({ country: address.countryId });

    // Load provinces, then match existing province
    this.addressApi.getProvinces().subscribe({
      next: (provinces: Psgc[]) => {
        this.provinces = provinces;
        addressGroup.get('province')?.enable();

        const matchedProvince = address.province
          ? provinces.find((p) => p.name === address.province)
          : undefined;
        if (matchedProvince) {
          addressGroup.patchValue({ province: matchedProvince.code });

          // Load cities, then match existing city
          this.addressApi.getCitiesMunicipalities(matchedProvince.code).subscribe({
            next: (cities: PsgcCityMunicipality[]) => {
              this.cities = cities;
              addressGroup.get('city')?.enable();

              const matchedCity = address.cityMunicipality
                ? cities.find((c) => c.name === address.cityMunicipality)
                : undefined;
              if (matchedCity) {
                addressGroup.patchValue({ city: matchedCity.name });
              }

              addressGroup.patchValue({ addressLine: address.street ?? '' });
              this.isLoading = false;
            },
            error: () => {
              addressGroup.patchValue({ addressLine: address.street ?? '' });
              this.isLoading = false;
            },
          });
        } else {
          addressGroup.patchValue({ addressLine: address.street ?? '' });
          this.isLoading = false;
        }
      },
      error: () => {
        addressGroup.patchValue({ addressLine: address.street ?? '' });
        this.isLoading = false;
      },
    });
  }

  onCountryChange(countryId: number | null): void {
    const addressGroup = this.supplierForm.get('address') as FormGroup;
    addressGroup.patchValue({ city: null, province: null });
    addressGroup.get('city')?.disable();
    addressGroup.get('province')?.disable();
    this.cities = [];
    this.provinces = [];

    if (countryId) {
      this.addressApi.getProvinces().subscribe({
        next: (data: Psgc[]) => {
          this.provinces = data;
          addressGroup.get('province')?.enable();
        },
        error: (err: unknown) => console.error('Failed to load provinces', err),
      });
    }
  }

  onProvinceChange(provinceCode: string | null): void {
    const addressGroup = this.supplierForm.get('address') as FormGroup;
    addressGroup.patchValue({ city: null });
    addressGroup.get('city')?.disable();
    this.cities = [];

    if (provinceCode) {
      this.addressApi.getCitiesMunicipalities(provinceCode).subscribe({
        next: (data: PsgcCityMunicipality[]) => {
          this.cities = data;
          addressGroup.get('city')?.enable();
        },
        error: (err: unknown) => console.error('Failed to load cities', err),
      });
    }
  }

  onSubmit(): void {
    if (this.supplierForm.invalid) {
      this.supplierForm.markAllAsTouched();
      return;
    }

    this.isSubmitting = true;
    const formValue = this.supplierForm.value;

    const payload: UpdateSupplierRequest = {
      name: formValue.name,
      email: formValue.email || undefined,
      phoneNumber: formValue.phone || undefined,
      address: undefined,
    };

    const addr = formValue.address;
    if (addr && addr.country && addr.city && addr.province && addr.addressLine) {
      const selectedCity = this.cities.find((c) => c.name === addr.city);
      const selectedProvince = this.provinces.find((p) => p.code === addr.province);
      payload.address = {
        userId: this.authService.currentUser()?.id ?? '',
        countryId: addr.country,
        cityMunicipality: addr.city,
        cityMunicipalityCode: selectedCity?.code,
        province: selectedProvince?.name ?? addr.province,
        provinceCode: addr.province,
        addressLine: addr.addressLine,
      };
    }

    this.supplierApi.update(this.supplierId, payload).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Supplier updated successfully',
        });
        this.router.navigate(['/receiving/suppliers']);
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
          this.router.navigate(['/receiving/suppliers']);
        },
      });
    } else {
      this.router.navigate(['/receiving/suppliers']);
    }
  }
}
