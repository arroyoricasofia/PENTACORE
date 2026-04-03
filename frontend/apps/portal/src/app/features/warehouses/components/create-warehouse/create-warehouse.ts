import { Title } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ReactiveFormsModule, FormBuilder, FormGroup, FormArray, Validators, FormsModule } from '@angular/forms';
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

@Component({
  selector: 'app-create-warehouse',
  imports: [
    CommonModule,
    ReactiveFormsModule,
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
  private fb = inject(FormBuilder);

  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private route = inject(ActivatedRoute);
  private warehouseApi = inject(WarehouseApiService);
  private accountsApi = inject(AccountsApiService);
  private addressApi = inject(AddressApiService);
  private authService = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);

  isEditMode = false;
  warehouseId: string | null = null;
  isSubmitting = false;

  // Reactive Form
  form: FormGroup;

  // Address dropdown data
  countries: Country[] = [];
  provinces: Psgc[] = [];
  cities: PsgcCityMunicipality[] = [];

  employees: User[] = [];

  statusOptions = [
    { label: 'Operational', value: true },
    { label: 'Offline', value: false },
  ];

  originalStaffIds: string[] = [];
  submitted = false;

  constructor() {
    this.form = this.fb.group({
      name: ['', Validators.required],
      addressLine: ['', Validators.required],
      status: [true, Validators.required],
      countryId: [null, Validators.required],
      province: [null, Validators.required],
      cityMunicipality: [null, Validators.required],
      staff: this.fb.array([]),
    });
  }

  get staffControls() {
    return this.form.get('staff') as FormArray;
  }

  // Validation getters
  get isWarehouseNameInvalid(): boolean {
    return this.submitted && (this.form.get('name')?.invalid || false);
  }

  get isStreetAddressInvalid(): boolean {
    return this.submitted && (this.form.get('addressLine')?.invalid || false);
  }

  get isCityInvalid(): boolean {
    return this.submitted && (this.form.get('cityMunicipality')?.invalid || false);
  }

  get isCountryInvalid(): boolean {
    return this.submitted && (this.form.get('countryId')?.invalid || false);
  }

  get isFormValid(): boolean {
    return this.form.valid;
  }

  ngOnInit(): void {
    this.titleService.setTitle('Create Warehouse | Pentacore');
    // Read warehouse_id from paramMap (URL segment) OR id from queryParamMap (query string)
    this.warehouseId = this.route.snapshot.paramMap.get('warehouse_id') || this.route.snapshot.queryParamMap.get('id');
    this.isEditMode = !!this.warehouseId;

    this.initializeData();
  }

  private initializeData(): void {
    // Load Employees independently
    this.accountsApi.getAll().subscribe({
      next: (res: User[]) => {
        this.employees = res || [];
      },
      error: (err: HttpErrorResponse) => console.error('Failed to load employees', err)
    });

    // Load Countries first, then Warehouse Data if in edit mode
    this.addressApi.getCountries().subscribe({
      next: (countries: Country[]) => {
        this.countries = countries;

        if (this.isEditMode && this.warehouseId) {
          this.loadWarehouse(this.warehouseId);
        }
      },
      error: (err: HttpErrorResponse) => {
        console.error('Failed to load countries', err);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to initialize required data.'
        });
      }
    });
  }

  private loadWarehouse(id: string): void {
    this.warehouseApi.getById(id).subscribe({
      next: (response: { warehouse: Warehouse; staff: User[] }) => {
        const w = response.warehouse;
        const staff = response.staff || [];
        
        console.log('Warehouse data:', w);

        // Patch basic fields using field names requested by user
        this.form.patchValue({
          name: w.name,
          status: w.isActive,
          addressLine: w.address?.street || '',
        });

        // Handle cascading address fields in STRICT order
        if (w.address) {
          // 1. Patch Country
          this.form.patchValue({ countryId: w.address.countryId });
          this.cdr.detectChanges();
          
          // 2. Load Provinces
          this.addressApi.getProvinces().subscribe({
            next: (provinces: Psgc[]) => {
              this.provinces = provinces;
              const matchedProvince = provinces.find((p) => p.name === w.address?.province);
              
              if (matchedProvince) {
                // 3. Patch Province
                this.form.patchValue({ province: matchedProvince.code });
                this.cdr.detectChanges();

                // 4. Load Cities ONLY after province is ready
                this.addressApi.getCitiesMunicipalities(matchedProvince.code).subscribe({
                  next: (cities: PsgcCityMunicipality[]) => {
                    this.cities = cities;
                    
                    // 5. Finally patch city once options are ready
                    const matchedCity = cities.find((c) => c.name === w.address?.cityMunicipality);
                    if (matchedCity) {
                      this.form.patchValue({ cityMunicipality: matchedCity.name });
                    }
                    this.cdr.detectChanges();
                  },
                  error: (err: unknown) => console.error('Failed to load cities', err)
                });
              }
            },
            error: (err: unknown) => console.error('Failed to load provinces', err)
          });
        }

        // Patch staff
        this.staffControls.clear();
        staff.forEach((s: User) => {
          this.staffControls.push(this.fb.group({
            name: [s.id],
            role: ['supervisor'], // Assuming default role if not specified
          }));
        });
        this.originalStaffIds = staff.map((s: User) => s.id);

        this.cdr.detectChanges();
      },
      error: (err: HttpErrorResponse) => {
        this.showApiError(err, 'Failed to load warehouse data.');
      }
    });
  }

  onCountryChange(countryId: number | null): void {
    this.form.patchValue({ province: null, cityMunicipality: null });
    this.provinces = [];
    this.cities = [];

    if (countryId) {
      this.addressApi.getProvinces().subscribe({
        next: (data: Psgc[]) => {
          this.provinces = data;
          this.cdr.detectChanges();
        },
        error: (err: unknown) => console.error('Failed to load provinces', err),
      });
    }
  }

  onProvinceChange(provinceCode: string | null): void {
    this.form.patchValue({ cityMunicipality: null });
    this.cities = [];

    if (provinceCode) {
      this.addressApi.getCitiesMunicipalities(provinceCode).subscribe({
        next: (data: PsgcCityMunicipality[]) => {
          this.cities = data;
          this.cdr.detectChanges();
        },
        error: (err: unknown) => console.error('Failed to load cities', err),
      });
    }
  }

  get staffNameOptions() {
    if (!Array.isArray(this.employees)) return [];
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
    this.staffControls.push(this.fb.group({
      name: [''],
      role: [''],
    }));
    this.cdr.detectChanges();
  }

  removeStaff(index: number): void {
    this.staffControls.removeAt(index);
    this.cdr.detectChanges();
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
    if (this.form.invalid) return;

    this.isSubmitting = true;
    const formVal = this.form.value;

    const selectedProvince = this.provinces.find((p) => p.code === formVal.province);
    const selectedCity = this.cities.find((c) => c.name === formVal.cityMunicipality);

    const addressDto = {
      userId: this.authService.currentUser()?.id ?? '',
      addressLine: formVal.addressLine,
      countryId: formVal.countryId!,
      cityMunicipality: formVal.cityMunicipality!,
      cityMunicipalityCode: selectedCity?.code,
      province: selectedProvince?.name ?? '',
      provinceCode: formVal.province ?? '',
    };

    const warehouseDto = {
      name: formVal.name,
      isActive: formVal.status,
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
    const currentStaffIds = Array.from(new Set(
        this.form.value.staff
            .map((s: { name: string; role: string }) => s.name)
            .filter((id: string) => !!id)
    ));

    const staffToAdd = currentStaffIds
        .filter((id): id is string => !this.originalStaffIds.includes(id as string))
        .map((id): { id: string; action: 'add'; role?: string } => {
            const memberRole = this.form.value.staff.find((s: { name: string; role: string }) => s.name === id)?.role;
            return { id: id as string, action: 'add' as const, role: memberRole };
        });

    const staffToRemove = this.originalStaffIds
        .filter((id): id is string => !currentStaffIds.includes(id as string))
        .map((id): { id: string; action: 'remove' } => ({ id: id as string, action: 'remove' as const }));

    const staffChanges = [...staffToAdd, ...staffToRemove];

    if (staffChanges.length > 0) {
      console.log('Sending staff changes:', staffChanges);
      this.warehouseApi.assignStaff(warehouseId, staffChanges).subscribe({
        next: () => this.finalizeSave(),
        error: (err: HttpErrorResponse) => {
            console.error('Failed to update staff:', err);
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
