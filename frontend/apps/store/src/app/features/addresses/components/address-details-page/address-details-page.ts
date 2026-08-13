import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Component, computed, inject, OnDestroy, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { CheckboxModule } from 'primeng/checkbox';
import { MessageModule } from 'primeng/message';
import { SkeletonModule } from 'primeng/skeleton';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { Subject, takeUntil } from 'rxjs';
import { Address, Psgc, PsgcCityMunicipality } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import { AddressApiService } from '../../../../shared/services/address-api';
import { UserApi } from '../../../user/services/user-api/user-api';

@Component({
  selector: 'app-address-details-page',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ButtonModule,
    InputTextModule,
    SelectModule,
    CheckboxModule,
    MessageModule,
    SkeletonModule,
    ConfirmDialogModule,
  ],
  templateUrl: './address-details-page.html',
  styleUrl: './address-details-page.scss',
})
export class AddressDetailsPage implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private fb = inject(FormBuilder);
  private titleService = inject(Title);
  private authService = inject(AuthService);
  private userApi = inject(UserApi);
  private addressApi = inject(AddressApiService);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);
  private platformId = inject(PLATFORM_ID);
  private destroy$ = new Subject<void>();
  protected brandThemeService = inject(BrandThemeService);

  user = this.authService.currentUser;
  addressId = signal<string>('');
  address = signal<Address | null>(null);
  loading = signal(true);
  saving = signal(false);
  deleting = signal(false);

  provinces = signal<Psgc[]>([]);
  citiesMunicipalities = signal<PsgcCityMunicipality[]>([]);
  isLoadingProvinces = signal(false);
  isLoadingCities = signal(false);

  private isInitialLoad = true;

  defaultShippingAddressId = computed(
    () => this.user()?.customerProfile?.defaultShippingAddressId ?? null
  );
  defaultBillingAddressId = computed(
    () => this.user()?.customerProfile?.defaultBillingAddressId ?? null
  );

  form: FormGroup = this.fb.group({
    addressLine: ['', [Validators.required, Validators.maxLength(255)]],
    province: [null],
    cityMunicipality: [null],
    isDefaultShipping: [false],
    isDefaultBilling: [false],
  });

  ngOnInit(): void {
    this.titleService.setTitle(`Edit Address | ${this.brandThemeService.companyName()}`);
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.addressId.set(id);
    }

    if (isPlatformBrowser(this.platformId)) {
      this.loadAddressData();
    }

    this.form
      .get('province')
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe((province: Psgc | null) => {
        if (this.isInitialLoad) return;
        this.form.get('cityMunicipality')?.setValue(null, { emitEvent: false });
        this.loadCities(province?.code);
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadAddressData(): void {
    const u = this.user();
    const id = this.addressId();
    if (!u || !id) {
      this.loading.set(false);
      return;
    }

    this.loading.set(true);
    this.isLoadingProvinces.set(true);

    this.addressApi.getProvinces().subscribe({
      next: provs => {
        this.provinces.set(provs || []);
        this.isLoadingProvinces.set(false);
        this.fetchUserAddresses(u.id, id);
      },
      error: () => {
        this.isLoadingProvinces.set(false);
        this.fetchUserAddresses(u.id, id);
      },
    });
  }

  private fetchUserAddresses(userId: string, targetId: string): void {
    this.userApi.getAddresses(userId).subscribe({
      next: addresses => {
        const found = (addresses || []).find(a => a.id === targetId) || null;
        this.address.set(found);

        if (found) {
          const provObj =
            this.provinces().find(p => p.name === found.province || p.code === found.provinceCode) ||
            (found.province ? ({ name: found.province, code: found.provinceCode || '' } as Psgc) : null);

          const isDefaultShip = this.defaultShippingAddressId() === targetId;
          const isDefaultBill = this.defaultBillingAddressId() === targetId;

          this.form.patchValue(
            {
              addressLine: found.addressLine || '',
              province: provObj,
              isDefaultShipping: isDefaultShip,
              isDefaultBilling: isDefaultBill,
            },
            { emitEvent: false }
          );

          this.loadCities(provObj?.code, found.cityMunicipality, found.cityMunicipalityCode);
        } else {
          this.loading.set(false);
          this.messageService.add({
            severity: 'warn',
            summary: 'Not Found',
            detail: 'Address could not be found in your address book.',
          });
        }
      },
      error: err => {
        console.error('[AddressDetailsPage] Failed to fetch address:', err);
        this.loading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load address details.',
        });
      },
    });
  }

  loadCities(provinceCode?: string, targetCityName?: string, targetCityCode?: string | null): void {
    this.isLoadingCities.set(true);
    this.citiesMunicipalities.set([]);
    this.addressApi.getCitiesMunicipalities(provinceCode).subscribe({
      next: cities => {
        this.citiesMunicipalities.set(cities || []);
        this.isLoadingCities.set(false);
        this.loading.set(false);

        if (targetCityName || targetCityCode) {
          const cityObj =
            (cities || []).find(c => c.name === targetCityName || c.code === targetCityCode) ||
            (targetCityName
              ? ({ name: targetCityName, code: targetCityCode || '' } as PsgcCityMunicipality)
              : null);
          this.form.patchValue({ cityMunicipality: cityObj }, { emitEvent: false });
        }
        this.isInitialLoad = false;
      },
      error: () => {
        this.citiesMunicipalities.set([]);
        this.isLoadingCities.set(false);
        this.loading.set(false);
        this.isInitialLoad = false;
      },
    });
  }

  onCancel(): void {
    this.router.navigate(['/account/user/addresses']);
  }

  onDelete(): void {
    const u = this.user();
    const id = this.addressId();
    if (!u || !id) return;

    this.confirmationService.confirm({
      message: 'Are you sure you want to delete this address from your address book?',
      header: 'Delete Address',
      icon: 'pi pi-trash',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.deleting.set(true);
        this.userApi.deleteAddress(u.id, id).subscribe({
          next: () => {
            this.authService.checkAuth().subscribe();
            this.deleting.set(false);
            this.messageService.add({
              severity: 'success',
              summary: 'Deleted',
              detail: 'Address deleted successfully.',
            });
            this.router.navigate(['/account/user/addresses']);
          },
          error: err => {
            console.error('[AddressDetailsPage] Failed to delete address:', err);
            this.deleting.set(false);
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Failed to delete address.',
            });
          },
        });
      },
    });
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const u = this.user();
    const id = this.addressId();
    if (!u || !id) return;

    this.saving.set(true);
    const formVal = this.form.value;

    const provinceObj = formVal.province as Psgc | null;
    const cityObj = formVal.cityMunicipality as PsgcCityMunicipality | null;

    const payload = {
      addressLine: String(formVal.addressLine || '').trim(),
      province: provinceObj?.name || (typeof formVal.province === 'string' ? formVal.province : undefined),
      provinceCode: provinceObj?.code,
      cityMunicipality: cityObj?.name || (typeof formVal.cityMunicipality === 'string' ? formVal.cityMunicipality : ''),
      cityMunicipalityCode: cityObj?.code,
    };

    this.userApi.updateAddress(u.id, id, payload).subscribe({
      next: () => {
        const promises: Promise<unknown>[] = [];

        if (formVal.isDefaultShipping && this.defaultShippingAddressId() !== id) {
          promises.push(this.userApi.setDefaultShippingAddress(u.id, id).toPromise());
        }
        if (formVal.isDefaultBilling && this.defaultBillingAddressId() !== id) {
          promises.push(this.userApi.setDefaultBillingAddress(u.id, id).toPromise());
        }

        Promise.allSettled(promises).then(() => {
          this.authService.checkAuth().subscribe();
          this.saving.set(false);
          this.messageService.add({
            severity: 'success',
            summary: 'Updated',
            detail: 'Address updated successfully.',
          });
          this.router.navigate(['/account/user/addresses']);
        });
      },
      error: err => {
        console.error('[AddressDetailsPage] Failed to update address:', err);
        this.saving.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to update address. Please check your inputs.',
        });
      },
    });
  }
}
