import {
  Component,
  inject,
  input,
  model,
  signal,
  computed,
  effect,
  untracked,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { CheckboxModule } from 'primeng/checkbox';
import { ButtonModule } from 'primeng/button';
import { MessageService } from 'primeng/api';
import { CheckoutStore } from '../../store/checkout.store';
import { Address, Psgc, PsgcCityMunicipality } from '@pentacore/models';
import { AddressApiService } from '../../../../shared/services/address-api';
import { AuthService } from '../../../../core/services/auth-service';

@Component({
  selector: 'app-address-form-dialogue',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    InputTextModule,
    SelectModule,
    CheckboxModule,
    ButtonModule,
  ],
  templateUrl: './address-form-dialogue.html',
  styleUrl: './address-form-dialogue.scss',
})
export class AddressFormDialogue {
  readonly checkoutStore = inject(CheckoutStore);
  private readonly addressApi = inject(AddressApiService);
  private readonly authService = inject(AuthService);
  private readonly messageService = inject(MessageService);

  visible = model<boolean>(false);
  address = input<Address | null>(null);

  readonly isEditMode = computed(() => !!this.address());
  readonly dialogTitle = computed(() =>
    this.isEditMode() ? 'Edit Shipping Address' : 'Add New Shipping Address'
  );

  addressLine = signal('');
  selectedProvince = signal<Psgc | null>(null);
  selectedCity = signal<PsgcCityMunicipality | null>(null);
  setAsDefault = signal(false);

  provinces = signal<Psgc[]>([]);
  citiesMunicipalities = signal<PsgcCityMunicipality[]>([]);
  isLoadingProvinces = signal(false);
  isLoadingCities = signal(false);
  formAttempted = signal(false);

  constructor() {
    effect(() => {
      const isVisible = this.visible();
      const addr = this.address();

      if (isVisible) {
        untracked(() => {
          this.formAttempted.set(false);
          this.loadProvinces();
          this.initFormData(addr);
        });
      }
    });
  }

  private initFormData(addr: Address | null): void {
    if (addr) {
      this.addressLine.set(addr.addressLine || '');
      this.setAsDefault.set(
        addr.id === this.checkoutStore.customerProfile()?.defaultShippingAddressId
      );

      // Pre-load cities and match city/province
      if (addr.provinceCode) {
        this.loadCitiesByProvince(addr.provinceCode, addr);
      } else {
        this.loadAllCities(addr);
      }
    } else {
      this.addressLine.set('');
      this.selectedProvince.set(null);
      this.selectedCity.set(null);
      this.setAsDefault.set(this.checkoutStore.addresses().length === 0);
      this.loadAllCities();
    }
  }

  private loadProvinces(): void {
    this.isLoadingProvinces.set(true);
    this.addressApi.getProvinces().subscribe({
      next: data => {
        this.provinces.set(data);
        this.isLoadingProvinces.set(false);

        const addr = this.address();
        if (addr?.provinceCode) {
          const match = data.find(p => p.code === addr.provinceCode);
          if (match) {
            this.selectedProvince.set(match);
          }
        }
      },
      error: () => {
        this.isLoadingProvinces.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Unable to load provinces.',
        });
      },
    });
  }

  private loadAllCities(matchAddr?: Address | null): void {
    this.isLoadingCities.set(true);
    this.addressApi.getCitiesMunicipalities().subscribe({
      next: data => {
        this.citiesMunicipalities.set(data);
        this.isLoadingCities.set(false);
        if (matchAddr) {
          this.matchCity(data, matchAddr);
        }
      },
      error: () => {
        this.isLoadingCities.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Unable to load cities.',
        });
      },
    });
  }

  private loadCitiesByProvince(provinceCode: string, matchAddr?: Address | null): void {
    this.isLoadingCities.set(true);
    this.addressApi.getCitiesMunicipalities(provinceCode).subscribe({
      next: data => {
        this.citiesMunicipalities.set(data);
        this.isLoadingCities.set(false);
        if (matchAddr) {
          this.matchCity(data, matchAddr);
        }
      },
      error: () => {
        this.isLoadingCities.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Unable to load cities for the selected province.',
        });
      },
    });
  }

  private matchCity(cities: PsgcCityMunicipality[], addr: Address): void {
    const match =
      cities.find(c => c.code === addr.cityMunicipalityCode) ||
      cities.find(c => c.name.toLowerCase() === (addr.cityMunicipality || '').toLowerCase());
    if (match) {
      this.selectedCity.set(match);
    }
  }

  onProvinceChange(province: Psgc | null): void {
    this.selectedProvince.set(province);
    this.selectedCity.set(null);

    if (province) {
      this.loadCitiesByProvince(province.code);
    } else {
      this.loadAllCities();
    }
  }

  onCityChange(city: PsgcCityMunicipality | null): void {
    this.selectedCity.set(city);
    if (city?.provinceCode) {
      const match = this.provinces().find(p => p.code === city.provinceCode);
      if (match) {
        this.selectedProvince.set(match);
      }
    }
  }

  isAddressLineInvalid(): boolean {
    return this.formAttempted() && !this.addressLine().trim();
  }

  isCityInvalid(): boolean {
    return this.formAttempted() && !this.selectedCity();
  }

  get canSave(): boolean {
    return !!(this.addressLine().trim() && this.selectedCity());
  }

  onSave(): void {
    this.formAttempted.set(true);
    const userId = this.authService.currentUser()?.id;
    const line = this.addressLine().trim();
    const city = this.selectedCity();
    const province = this.selectedProvince();

    if (!userId || !line || !city) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Incomplete Address',
        detail: 'Please fill in all required address fields.',
      });
      return;
    }

    const payload = {
      addressLine: line,
      province: province?.name,
      provinceCode: province?.code,
      cityMunicipality: city.name,
      cityMunicipalityCode: city.code,
      countryId: 1,
    };

    const currentAddr = this.address();
    if (currentAddr) {
      this.checkoutStore.updateAddress({
        userId,
        addressId: currentAddr.id,
        address: payload,
        setAsDefault: this.setAsDefault(),
      });
    } else {
      this.checkoutStore.createAddress({
        userId,
        address: payload,
        setAsDefault: this.setAsDefault(),
      });
    }

    this.visible.set(false);
  }

  onCancel(): void {
    this.visible.set(false);
  }
}
