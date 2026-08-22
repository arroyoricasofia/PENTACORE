import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Component, inject, OnDestroy, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { CheckboxModule } from 'primeng/checkbox';
import { MessageModule } from 'primeng/message';
import { MessageService } from 'primeng/api';
import { Subject, takeUntil } from 'rxjs';
import { Psgc, PsgcCityMunicipality } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import { AddressApiService } from '../../../../shared/services/address-api';
import { UserApi } from '../../../user/services/user-api/user-api';

@Component({
  selector: 'app-create-address-page',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ButtonModule,
    InputTextModule,
    SelectModule,
    CheckboxModule,
    MessageModule,
  ],
  templateUrl: './create-address-page.html',
  styleUrl: './create-address-page.scss',
})
export class CreateAddressPage implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private titleService = inject(Title);
  private authService = inject(AuthService);
  private userApi = inject(UserApi);
  private addressApi = inject(AddressApiService);
  private messageService = inject(MessageService);
  private platformId = inject(PLATFORM_ID);
  private destroy$ = new Subject<void>();
  protected brandThemeService = inject(BrandThemeService);

  user = this.authService.currentUser;
  submitting = signal(false);

  provinces = signal<Psgc[]>([]);
  citiesMunicipalities = signal<PsgcCityMunicipality[]>([]);
  isLoadingProvinces = signal(false);
  isLoadingCities = signal(false);

  form: FormGroup = this.fb.group({
    addressLine: ['', [Validators.required, Validators.maxLength(255)]],
    province: [null],
    cityMunicipality: [null, [Validators.required]],
    isDefaultShipping: [false],
    isDefaultBilling: [false],
  });

  ngOnInit(): void {
    this.titleService.setTitle(`Add New Address | ${this.brandThemeService.companyName()}`);
    if (isPlatformBrowser(this.platformId)) {
      this.loadProvinces();
      this.loadCities();
    }

    this.form
      .get('province')
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe((province: Psgc | null) => {
        this.form.get('cityMunicipality')?.setValue(null, { emitEvent: false });
        this.loadCities(province?.code);
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadProvinces(): void {
    this.isLoadingProvinces.set(true);
    this.addressApi.getProvinces().subscribe({
      next: data => {
        this.provinces.set(data || []);
        this.isLoadingProvinces.set(false);
      },
      error: () => {
        this.isLoadingProvinces.set(false);
      },
    });
  }

  loadCities(provinceCode?: string): void {
    this.isLoadingCities.set(true);
    this.citiesMunicipalities.set([]);
    this.addressApi.getCitiesMunicipalities(provinceCode).subscribe({
      next: data => {
        this.citiesMunicipalities.set(data || []);
        this.isLoadingCities.set(false);
      },
      error: () => {
        this.citiesMunicipalities.set([]);
        this.isLoadingCities.set(false);
      },
    });
  }

  onCancel(): void {
    this.router.navigate(['/account/user/addresses']);
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const u = this.user();
    if (!u) return;

    this.submitting.set(true);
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

    this.userApi.storeAddress(u.id, payload).subscribe({
      next: createdAddr => {
        const addrId = createdAddr.id;
        const promises: Promise<unknown>[] = [];

        if (formVal.isDefaultShipping && addrId) {
          promises.push(this.userApi.setDefaultShippingAddress(u.id, addrId).toPromise());
        }
        if (formVal.isDefaultBilling && addrId) {
          promises.push(this.userApi.setDefaultBillingAddress(u.id, addrId).toPromise());
        }

        Promise.allSettled(promises).then(() => {
          this.authService.checkAuth().subscribe();
          this.submitting.set(false);
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Address added to your address book.',
          });
          this.router.navigate(['/account/user/addresses']);
        });
      },
      error: err => {
        console.error('[CreateAddressPage] Failed to save address:', err);
        this.submitting.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to create address. Please check your inputs.',
        });
      },
    });
  }
}
