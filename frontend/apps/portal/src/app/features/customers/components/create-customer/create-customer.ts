import {
  Component,
  EventEmitter,
  Input,
  Output,
  inject,
  signal,
  DestroyRef,
  ChangeDetectorRef,
  OnInit,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { ToastModule } from 'primeng/toast';
import { MessageModule } from 'primeng/message';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { MessageService, ConfirmationService } from 'primeng/api';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { GuestCustomersApiService } from '../../services/guest-customers-api';
import { AddressApiService } from '../../../../shared/services/address-api';
import { GuestCustomerIndexResponse, User, Psgc, PsgcCityMunicipality } from '@pentacore/models';

@Component({
  selector: 'app-create-customer',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    DialogModule,
    ButtonModule,
    InputTextModule,
    SelectModule,
    ToastModule,
    MessageModule,
    ConfirmDialogModule,
  ],
  providers: [MessageService],
  templateUrl: './create-customer.html',
  styleUrl: './create-customer.scss',
})
export class CreateCustomer implements OnInit {
  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() customerCreated = new EventEmitter<GuestCustomerIndexResponse>();

  private fb = inject(FormBuilder);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);
  private guestApi = inject(GuestCustomersApiService);
  private addressApi = inject(AddressApiService);
  private destroyRef = inject(DestroyRef);
  private cdr = inject(ChangeDetectorRef);

  provinces = signal<Psgc[]>([]);
  cities = signal<PsgcCityMunicipality[]>([]);
  isLoadingProvinces = signal(false);
  isLoadingCities = signal(false);

  form: FormGroup = this.fb.group({
    firstName: ['', [Validators.required, Validators.minLength(2)]],
    lastName: ['', [Validators.required, Validators.minLength(2)]],
    companyName: [''],
    emailAddress: ['', [Validators.required, Validators.email]],
    contactNo: ['', [Validators.required, Validators.pattern(/^[0-9]{10,11}$/)]],
    addressLine: ['', Validators.required],
    province: [null as Psgc | null],
    cityMunicipality: [null as PsgcCityMunicipality | null, [Validators.required]],
  });

  errorMessage = signal<string | null>(null);

  get f() {
    return this.form.controls;
  }

  ngOnInit(): void {
    this.loadProvinces();
    this.loadAllCities();
  }

  loadProvinces() {
    this.isLoadingProvinces.set(true);
    this.addressApi
      .getProvinces()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: data => {
          this.provinces.set(data);
          this.isLoadingProvinces.set(false);
        },
        error: () => this.isLoadingProvinces.set(false),
      });
  }

  loadAllCities() {
    this.isLoadingCities.set(true);
    this.addressApi
      .getCitiesMunicipalities()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: data => {
          this.cities.set(data);
          this.isLoadingCities.set(false);
        },
        error: () => this.isLoadingCities.set(false),
      });
  }

  onProvinceChange(province: Psgc | null) {
    this.form.patchValue({ cityMunicipality: null });

    if (!province) {
      // Province cleared — restore the full city list
      this.loadAllCities();
      return;
    }

    this.isLoadingCities.set(true);
    this.addressApi
      .getCitiesMunicipalities(province.code)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: data => {
          this.cities.set(data);
          this.isLoadingCities.set(false);
          this.cdr.detectChanges();
        },
        error: () => this.isLoadingCities.set(false),
      });
  }

  onCityChange(city: PsgcCityMunicipality | null) {
    if (!city) return;
    const currentProvince = this.form.get('province')?.value;
    if (!currentProvince && city.provinceCode) {
      const province = this.provinces().find(p => p.code === city.provinceCode);
      if (province) {
        this.form.patchValue({ province });
        // Optionally reload cities for that province to keep the list focused,
        // or just let the user see the selected city. Let's filter cities to that province.
        this.addressApi
          .getCitiesMunicipalities(province.code)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: data => {
              this.cities.set(data);
            },
          });
      }
    }
  }

  isInvalid(field: string): boolean {
    const control = this.form.get(field);
    return !!(control && control.invalid && control.touched);
  }

  getError(field: string): string {
    const control = this.form.get(field);
    if (!control || !control.errors || !control.touched) return '';

    if (control.errors['required']) return 'This field is required.';
    if (control.errors['email']) return 'Enter a valid email address.';
    if (control.errors['minlength'])
      return `Minimum ${control.errors['minlength'].requiredLength} characters required.`;
    if (control.errors['pattern']) {
      if (field === 'contactNo') return 'Enter a valid 10-11 digit phone number.';
    }
    return 'Invalid value.';
  }

  cancel() {
    this.confirmationService.confirm({
      message: 'Are you sure you want to cancel? All entered information will be lost.',
      header: 'Discard Changes?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, discard',
      rejectLabel: 'Keep editing',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.resetForm();
        this.visible = false;
        this.visibleChange.emit(false);
      },
    });
  }

  createCustomer() {
    this.errorMessage.set(null);
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    const val = this.form.value;

    // Explicitly handle empty strings to avoid Zod email validation errors
    const email = val.emailAddress && val.emailAddress.trim() !== '' ? val.emailAddress : undefined;
    const province = val.province as Psgc | null;
    const city = val.cityMunicipality as PsgcCityMunicipality | null;

    this.guestApi
      .create({
        firstName: val.firstName,
        lastName: val.lastName,
        email: email,
        contactNo: val.contactNo || undefined,
        companyName: val.companyName || undefined,
        addressLine: val.addressLine || undefined,
        cityMunicipality: city?.name || undefined,
        province: province?.name || undefined,
      })
      .subscribe({
        next: (user: User) => {
          this.visible = false;
          this.visibleChange.emit(false);
          this.messageService.add({
            severity: 'success',
            summary: 'Customer Created',
            detail: `${user.firstName || ''} ${user.lastName || ''} has been created successfully.`,
            life: 4000,
          });

          this.customerCreated.emit(user as unknown as GuestCustomerIndexResponse);

          this.resetForm();
        },
        error: err => {
          const errorMessage = err.error?.message || err.message || 'Failed to create customer.';
          this.errorMessage.set(errorMessage);

          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: errorMessage,
            life: 6000,
          });
        },
      });
  }

  resetForm() {
    this.form.reset();
    this.loadAllCities();
  }
}
