import { Title } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal, ChangeDetectorRef } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ReactiveFormsModule,
  FormBuilder,
  FormGroup,
  Validators,
  FormsModule,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { ToastModule } from 'primeng/toast';
import { WarehouseApiService } from '../../services/warehouse-api';
import { AddressApiService } from '../../../../shared/services/address-api';
import { Psgc, PsgcCityMunicipality } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';

@Component({
  selector: 'app-create-warehouse',
  standalone: true,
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
  providers: [MessageService, ConfirmationService],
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
  private addressApi = inject(AddressApiService);
  private authService = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);

  isSubmitting = false;
  submitted = false;

  form: FormGroup;
  provinces = signal<Psgc[]>([]);
  cities = signal<PsgcCityMunicipality[]>([]);
  isLoadingProvinces = signal<boolean>(false);
  isLoadingCities = signal<boolean>(false);

  statusOptions = [
    { label: 'Operational', value: true },
    { label: 'Offline', value: false },
  ];

  constructor() {
    this.form = this.fb.group({
      name: ['', Validators.required],
      addressLine: ['', Validators.required],
      status: [true, Validators.required],
      province: [null, Validators.required],
      cityMunicipality: [null],
    });
  }

  get isWarehouseNameInvalid(): boolean {
    return this.submitted && (this.form.get('name')?.invalid || false);
  }

  get isProvinceInvalid(): boolean {
    return this.submitted && (this.form.get('province')?.invalid || false);
  }

  get isStreetAddressInvalid(): boolean {
    return this.submitted && (this.form.get('addressLine')?.invalid || false);
  }

  get isCityInvalid(): boolean {
    return this.submitted && (this.form.get('cityMunicipality')?.invalid || false);
  }

  ngOnInit(): void {
    this.titleService.setTitle('Create Warehouse | Pentacore');
    this.loadProvinces();
    this.loadAllCities();
  }

  private loadProvinces(): void {
    this.isLoadingProvinces.set(true);
    this.addressApi.getProvinces().subscribe({
      next: (data: Psgc[]) => {
        this.provinces.set(data || []);
        this.isLoadingProvinces.set(false);
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoadingProvinces.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Address Data Error',
          detail: 'Failed to load provinces list.',
        });
        this.cdr.markForCheck();
      },
    });
  }

  private loadAllCities(): void {
    this.isLoadingCities.set(true);
    this.addressApi.getCitiesMunicipalities().subscribe({
      next: data => {
        this.cities.set(data || []);
        this.isLoadingCities.set(false);
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoadingCities.set(false);
        this.cdr.markForCheck();
      },
    });
  }

  onProvinceChange(province: Psgc | null): void {
    this.form.patchValue({ cityMunicipality: null });

    if (province) {
      this.isLoadingCities.set(true);
      this.addressApi.getCitiesMunicipalities(province.code).subscribe({
        next: (data: PsgcCityMunicipality[]) => {
          this.cities.set(data || []);
          this.isLoadingCities.set(false);
          this.cdr.markForCheck();
        },
        error: () => {
          this.isLoadingCities.set(false);
          this.cdr.markForCheck();
        },
      });
    } else {
      this.loadAllCities();
    }
  }

  onCityChange(city: PsgcCityMunicipality | null): void {
    const currentProvince = this.form.get('province')?.value;
    if (city && !currentProvince && city.province) {
      const match = this.provinces().find(
        p => p.name.toLowerCase() === city.province?.toLowerCase()
      );
      if (match) {
        this.form.patchValue({ province: match });
        this.cdr.markForCheck();
      }
    }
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
    if (this.form.invalid) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Error',
        detail: 'Please complete the required warehouse details before saving.',
      });
      return;
    }

    this.confirmationService.confirm({
      header: 'Confirm Warehouse Creation',
      message: 'Create this warehouse?',
      icon: 'pi pi-building',
      acceptLabel: 'Create Warehouse',
      rejectLabel: 'Review Again',
      acceptButtonStyleClass: 'p-button-primary',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => this.submitWarehouse(),
    });
  }

  private submitWarehouse(): void {
    this.isSubmitting = true;
    const formVal = this.form.getRawValue();

    const provinceVal = formVal.province;
    const cityVal = formVal.cityMunicipality;

    const selectedProvince =
      typeof provinceVal === 'object' && provinceVal !== null
        ? (provinceVal as Psgc)
        : this.provinces().find(p => p.code === provinceVal || p.name === provinceVal);

    const selectedCity =
      typeof cityVal === 'object' && cityVal !== null
        ? (cityVal as PsgcCityMunicipality)
        : this.cities().find(c => c.name === cityVal || c.code === cityVal);

    const cityName = selectedCity?.name ?? (typeof cityVal === 'string' ? cityVal : '');
    const provinceName = selectedProvince?.name ?? (typeof provinceVal === 'string' ? provinceVal : '');

    const addressDto = {
      userId: this.authService.currentUser()?.id ?? '',
      addressLine: formVal.addressLine,
      cityMunicipality: cityName,
      cityMunicipalityCode: selectedCity?.code,
      province: provinceName,
      provinceCode: selectedProvince?.code ?? '',
    };

    const warehouseDto = {
      name: formVal.name,
      isActive: formVal.status,
      address: addressDto,
    };

    this.warehouseApi.create(warehouseDto).subscribe({
      next: () => this.finalizeSave(),
      error: (err: HttpErrorResponse) => {
        this.isSubmitting = false;
        this.showApiError(err, 'Failed to create warehouse.');
      },
    });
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

  private finalizeSave(): void {
    this.router.navigate(['/warehouses'], {
      queryParams: { toast: 'created' },
    });
  }
}
