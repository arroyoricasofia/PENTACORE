import { Title } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { ToastModule } from 'primeng/toast';
import { WarehouseApiService } from '../../services/warehouse-api';
import { AccountsApiService } from '../../../accounts/services/accounts-api';
import { AddressApiService } from '../../../../shared/services/address-api';
import { User, Warehouse, Country, Psgc, PsgcCityMunicipality } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';

interface StaffMember {
  id: string;
  name: string;
  role: string;
}

@Component({
  selector: 'app-create-warehouse',
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    InputTextModule,
    TextareaModule,
    SelectModule,
    ConfirmDialogModule,
    ToastModule,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './create-warehouse.html',
  styleUrl: './create-warehouse.scss',
})
export class CreateWarehouse implements OnInit {
  private titleService = inject(Title);

  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private route = inject(ActivatedRoute);
  private warehouseApi = inject(WarehouseApiService);
  private accountsApi = inject(AccountsApiService);
  private addressApi = inject(AddressApiService);
  private authService = inject(AuthService);

  isEditMode = false;
  warehouseId: string | null = null;
  isSubmitting = false;

  // Form fields
  warehouseName = '';
  streetAddress = '';
  selectedCountryId: number | null = null;
  selectedProvinceCode: string | null = null;
  selectedCityName: string | null = null;
  selectedStatus = true;

  // Address dropdown data
  countries: Country[] = [];
  provinces: Psgc[] = [];
  cities: PsgcCityMunicipality[] = [];

  employees: User[] = [];

  statusOptions = [
    { label: 'Operational', value: true },
    { label: 'Offline', value: false },
  ];

  staffList: StaffMember[] = [];
  originalStaffIds: string[] = [];

  private nextStaffId = 0;
  submitted = false;

  // Validation getters
  get isWarehouseNameInvalid(): boolean {
    return this.submitted && !this.warehouseName.trim();
  }

  get isStreetAddressInvalid(): boolean {
    return this.submitted && !this.streetAddress.trim();
  }

  get isCityInvalid(): boolean {
    return this.submitted && !this.selectedCityName;
  }

  get isCountryInvalid(): boolean {
    return this.submitted && !this.selectedCountryId;
  }

  get isFormValid(): boolean {
    return (
      !!this.warehouseName.trim() &&
      !!this.streetAddress.trim() &&
      !!this.selectedCityName &&
      !!this.selectedCountryId
    );
  }

  ngOnInit(): void {
    this.titleService.setTitle('Create Warehouse | Pentacore');
    this.warehouseId = this.route.snapshot.queryParamMap.get('id');
    this.isEditMode = !!this.warehouseId;

    this.loadCountries();
    this.loadInitialData();
  }

  private loadCountries(): void {
    this.addressApi.getCountries().subscribe({
      next: (data: Country[]) => (this.countries = data),
      error: (err: unknown) => console.error('Failed to load countries', err),
    });
  }

  onCountryChange(countryId: number | null): void {
    this.selectedProvinceCode = null;
    this.selectedCityName = null;
    this.provinces = [];
    this.cities = [];

    if (countryId) {
      this.addressApi.getProvinces().subscribe({
        next: (data: Psgc[]) => {
          this.provinces = data;
        },
        error: (err: unknown) => console.error('Failed to load provinces', err),
      });
    }
  }

  onProvinceChange(provinceCode: string | null): void {
    this.selectedCityName = null;
    this.cities = [];

    if (provinceCode) {
      this.addressApi.getCitiesMunicipalities(provinceCode).subscribe({
        next: (data: PsgcCityMunicipality[]) => {
          this.cities = data;
        },
        error: (err: unknown) => console.error('Failed to load cities', err),
      });
    }
  }

  private loadInitialData(): void {
    this.accountsApi.getAll().subscribe((response: any) => {
      console.log('Raw employees response:', response);
      this.employees = response.data || response || [];
      if (this.isEditMode) {
        this.loadWarehouse(this.warehouseId!);
      }
    });
  }

  private loadWarehouse(id: string): void {
    this.warehouseApi.get(id).subscribe((data: { warehouse: Warehouse; staff: User[] }) => {
      const w = data.warehouse;
      const staff = data.staff;

      this.warehouseName = w.name;
      this.selectedStatus = w.isActive;
      this.streetAddress = w.address?.street || '';

      if (w.address) {
        this.selectedCountryId = w.address.countryId;
        this.prepopulateAddress(w.address);
      }

      this.staffList = staff.map((s: User) => ({
        id: s.id,
        name: s.id,
        role: 'supervisor',
      }));
      this.originalStaffIds = this.staffList.map((s) => s.id);
    });
  }

  private prepopulateAddress(address: {
    countryId: number;
    province: string;
    cityMunicipality: string;
    street: string | null;
  }): void {
    this.addressApi.getProvinces().subscribe({
      next: (provinces: Psgc[]) => {
        this.provinces = provinces;
        const matchedProvince = provinces.find((p) => p.name === address.province);
        if (matchedProvince) {
          this.selectedProvinceCode = matchedProvince.code;

          this.addressApi.getCitiesMunicipalities(matchedProvince.code).subscribe({
            next: (cities: PsgcCityMunicipality[]) => {
              this.cities = cities;
              const matchedCity = cities.find((c) => c.name === address.cityMunicipality);
              if (matchedCity) {
                this.selectedCityName = matchedCity.name;
              }
            },
            error: (err: unknown) => console.error('Failed to load cities', err),
          });
        }
      },
      error: (err: unknown) => console.error('Failed to load provinces', err),
    });
  }

  get staffNameOptions() {
    return this.employees.map((e) => ({
      label: `${e.firstName} ${e.lastName}`,
      value: e.id,
    }));
  }

  staffRoleOptions = [
    { label: 'Warehouse Supervisor', value: 'supervisor' },
    { label: 'Assistant Administrator', value: 'asst-admin' },
    { label: 'Inventory Clerk', value: 'inventory-clerk' },
    { label: 'Forklift Operator', value: 'forklift-operator' },
  ];

  addStaff(): void {
    const id = `temp-${this.nextStaffId++}`;
    this.staffList.push({ id, name: '', role: '' });
  }

  removeStaff(id: string): void {
    this.staffList = this.staffList.filter((s) => s.id !== id);
  }

  private confirmLeave(destination: () => void): void {
    this.confirmationService.confirm({
      message: 'Are you sure you want to leave? Any unsaved changes will be lost.',
      header: 'Leave Page',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Leave',
      rejectLabel: 'Stay',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: destination,
    });
  }

  onBack(): void {
    this.confirmLeave(() => this.router.navigate(['/warehouses']));
  }

  onCancel(): void {
    this.confirmLeave(() => this.router.navigate(['/warehouses']));
  }

  onSave(): void {
    this.submitted = true;
    if (!this.isFormValid) return;

    this.isSubmitting = true;

    const selectedProvince = this.provinces.find((p) => p.code === this.selectedProvinceCode);
    const selectedCity = this.cities.find((c) => c.name === this.selectedCityName);

    const addressDto = {
      userId: this.authService.currentUser()?.id ?? '',
      addressLine: this.streetAddress,
      countryId: this.selectedCountryId!,
      cityMunicipality: this.selectedCityName!,
      cityMunicipalityCode: selectedCity?.code,
      province: selectedProvince?.name ?? '',
      provinceCode: this.selectedProvinceCode ?? '',
    };

    const warehouseDto = {
      name: this.warehouseName,
      isActive: this.selectedStatus,
      address: addressDto,
    };

    if (this.isEditMode) {
      this.warehouseApi.update(this.warehouseId!, warehouseDto).subscribe({
        next: (updatedWarehouse) => {
          this.updateStaff(updatedWarehouse.id);
        },
        error: (err: HttpErrorResponse) => {
          this.isSubmitting = false;
          this.showApiError(err, 'Failed to update warehouse.');
        },
      });
    } else {
      this.warehouseApi.create(warehouseDto).subscribe({
        next: (newWarehouse) => {
          this.updateStaff(newWarehouse.id);
        },
        error: (err: HttpErrorResponse) => {
          this.isSubmitting = false;
          this.showApiError(err, 'Failed to create warehouse.');
        },
      });
    }
  }

  private showApiError(err: HttpErrorResponse, fallback: string): void {
    let detail = fallback;

    if (err.status === 409) {
      detail = 'A warehouse with this name already exists. Please choose a different name.';
    } else if (err.error?.errors && Array.isArray(err.error.errors)) {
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
      summary: 'Error',
      detail,
    });
  }

  private updateStaff(warehouseId: string): void {
    // De-duplicate staff IDs from the UI list
    const currentStaffIds = Array.from(new Set(
        this.staffList
            .map((s) => s.name)
            .filter((id) => !!id && !id.startsWith('temp-'))
    ));

    const staffToAdd = currentStaffIds
        .filter(id => !this.originalStaffIds.includes(id))
        .map(id => ({ id, action: 'add' as const }));

    const staffToRemove = this.originalStaffIds
        .filter(id => !currentStaffIds.includes(id))
        .map(id => ({ id, action: 'remove' as const }));

    const staffChanges = [...staffToAdd, ...staffToRemove];

    if (staffChanges.length > 0) {
      console.log('Sending staff changes:', staffChanges);
      this.warehouseApi.assignStaff(warehouseId, staffChanges).subscribe({
        next: () => this.finalizeSave(),
        error: (err: HttpErrorResponse) => {
            console.error('Failed to update staff:', err);
            // Even if staff assignment fails, the warehouse itself was already created/updated.
            // We'll show an error but still finalize the save (or we could stay on page).
            this.showApiError(err, 'Warehouse saved, but staff assignment failed.');
            this.finalizeSave();
        }
      });
    } else {
      console.log('No staff changes detected, skipping assign call.');
      this.finalizeSave();
    }
  }

  private finalizeSave(): void {
    this.router.navigate(['/warehouses'], {
      queryParams: { toast: this.isEditMode ? 'updated' : 'created' },
    });
  }
}
