import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit, signal, DestroyRef, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { AutoCompleteCompleteEvent, AutoCompleteModule } from 'primeng/autocomplete';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';
import { TableModule } from 'primeng/table';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { ConfirmationService, MessageService } from 'primeng/api';
import { CreateCustomer } from '../../../customers/components/create-customer/create-customer';
import { SelectedItem, SelectItems } from '../select-items/select-items';
import { FormArray } from '@angular/forms';
import { SearchGuestCustomerModal } from '../../../customers/components/search-guest-customer-modal/search-guest-customer-modal';
import { FulfillmentMethodModal, FulfillmentSelection } from '../fulfillment-method-modal/fulfillment-method-modal';
import { GuestCustomerIndexResponse, Warehouse, SupplyType, DeliveryMethod, Psgc, PsgcCityMunicipality, SocialPlatform } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import { QuotationsApiService } from '../../services/quotations-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { AddressApiService } from '../../../../shared/services/address-api';
import { QuotationCreateRequest } from '@pentacore/validators';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

interface SocialFormValue {
  platform: string;
  url: string;
}

interface QuotationItem {
  variationId: number;
  qty: number | null;
  description: string;
  unit: string;
  unitPrice: number | null;
  discountPrice: number | null;
  supply: SupplyType;
}

@Component({
  selector: 'app-create-quotation-page',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    ButtonModule,
    InputTextModule,
    AutoCompleteModule,
    InputGroupModule,
    InputGroupAddonModule,
    SelectModule,
    DatePickerModule,
    TableModule,
    ConfirmDialogModule,
    ToastModule,
    CreateCustomer,
    SelectItems,
    SearchGuestCustomerModal,
    FulfillmentMethodModal,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './create-quotation-page.html',
  styleUrl: './create-quotation-page.scss',
})
export class CreateQuotationPage implements OnInit {
  private titleService = inject(Title);
  private guestApi = inject(WarehouseApiService); // just for naming conventions, using warehouseApi next
  private warehouseApi = inject(WarehouseApiService);
  private quotationsApi = inject(QuotationsApiService);
  private addressApi = inject(AddressApiService);
  private destroyRef = inject(DestroyRef);
  private route = inject(ActivatedRoute);
  private cdr = inject(ChangeDetectorRef);

  warehouses = signal<Warehouse[]>([]);
  regions = signal<Psgc[]>([]);
  provinces = signal<Psgc[]>([]);
  cities = signal<PsgcCityMunicipality[]>([]);
  regionHasProvinces = signal<boolean>(true);

  ngOnInit(): void {
    this.titleService.setTitle('Create Quotation | Pentacore');

    // Load warehouses on init
    this.warehouseApi.getAll()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(res => {
        this.warehouses.set(res);
      });

    // Load PSGC regions on init
    this.addressApi.getRegions()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.regions.set(data);
          // Disable all dependent fields until region is chosen
          this.form.get('province')?.disable({ emitEvent: false });
          this.form.get('city')?.disable({ emitEvent: false });
          this.form.get('barangay')?.disable({ emitEvent: false });
          this.form.get('address')?.disable({ emitEvent: false });
        },
        error: () => this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load regions. Please refresh the page.',
          life: 5000,
        }),
      });

    // Check for auto-open query param
    const openSearch = this.route.snapshot.queryParamMap.get('openSearch');
    if (openSearch === 'true') {
      setTimeout(() => this.showSearchModal.set(true), 0);
    }
  }

  private fb = inject(FormBuilder);
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private auth = inject(AuthService);

  showCreateCustomerDialog = false;
  showItemsDialog = signal(false);
  showSearchModal = signal(false);
  showFulfillmentModal = signal(false);

  form: FormGroup = this.fb.group({
    customerProfile: ['', Validators.required],
    warehouseId: ['', Validators.required],
    clientName: ['', Validators.required],
    companyName: [''],
    contactNo: ['', [Validators.required, Validators.pattern(/^[0-9]{10,11}$/)]],
    customerEmail: ['', [Validators.email]],
    address: ['', Validators.required],
    barangay: ['', Validators.required],
    city: [null, Validators.required],
    province: [null, Validators.required],
    region: [null, Validators.required],
    deliveryCharge: [null, [Validators.required, Validators.min(0)]],
    shippingMethod: [DeliveryMethod.DELIVERY],
    socials: this.fb.array([]),
  });

  get socials(): FormArray {
    return this.form.get('socials') as FormArray;
  }

  addSocial() {
    this.socials.push(this.fb.group({
      platform: [''],
      url: ['']
    }));
  }

  removeSocial(index: number) {
    this.socials.removeAt(index);
  }

  onCustomerSelected(customer: GuestCustomerIndexResponse) {
    this.form.patchValue({
      customerProfile: customer.id,
      clientName: `${customer.firstName} ${customer.lastName}`.trim(),
      companyName: customer.customerProfile?.companyName || '',
      contactNo: customer.contactNo,
      customerEmail: customer.email,
    });

    // Populate socials
    this.socials.clear();
    if (customer.customerSocials && customer.customerSocials.length > 0) {
      customer.customerSocials.forEach(s => {
        this.socials.push(this.fb.group({
          platform: [s.platform],
          url: [s.url]
        }));
      });
    }

    if (customer.customerProfile?.shippingAddress) {
      const addr = customer.customerProfile.shippingAddress;
      const provinceName = addr.province || '';
      const cityName = addr.cityMunicipality || '';
      const barangayName = addr.barangay || '';
      const cleanAddressLine = addr.addressLine || '';

      // Try to match a region then cascade
      // First, check if the province name matches a known region (NCR case)
      const matchedRegionByProvince = this.regions().find(
        (r) => r.name.toLowerCase() === provinceName.toLowerCase()
      );

      if (matchedRegionByProvince) {
        // NCR-type: province field stored region name as fallback
        this.form.patchValue({ region: matchedRegionByProvince.code });
        this._loadRegionCitiesAndMatch(matchedRegionByProvince, cityName, barangayName, cleanAddressLine);
      } else {
        // Normal: try to match a region whose provinces include the stored province name
        // We load all regions and find one that has a province matching provinceName
        this._restoreNormalAddress(provinceName, cityName, barangayName, cleanAddressLine);
      }
    }

    this.onSearchModalHide();
  }

  /** Restore province → city cascade for non-NCR addresses. */
  private _restoreNormalAddress(
    provinceName: string,
    cityName: string,
    barangayName: string,
    addressLine: string
  ): void {
    // Attempt to match province across all provinces from any region
    // by scanning regions one-by-one until we find the province
    const tryNextRegion = (regionIndex: number): void => {
      if (regionIndex >= this.regions().length) {
        // Fallback: patch raw strings
        this.form.patchValue({ barangay: barangayName, address: addressLine });
        this.form.get('barangay')?.enable({ emitEvent: false });
        this.form.get('address')?.enable({ emitEvent: false });
        return;
      }

      const region = this.regions()[regionIndex];
      this.addressApi.getRegionProvinces(region.code).subscribe({
        next: (provinces) => {
          const matchedProvince = provinces.find(
            (p) => p.name.toLowerCase() === provinceName.toLowerCase()
          );

          if (matchedProvince) {
            this.form.patchValue({ region: region.code });
            this.regionHasProvinces.set(true);
            this.provinces.set(provinces);
            this.form.get('province')?.enable({ emitEvent: false });
            this.form.patchValue({ province: matchedProvince.code });

            this.addressApi.getCitiesMunicipalities(matchedProvince.code).subscribe({
              next: (cities) => {
                this.cities.set(cities);
                this.form.get('city')?.enable({ emitEvent: false });
                const matchedCity = cities.find(
                  (c) => c.name.toLowerCase() === cityName.toLowerCase()
                );
                if (matchedCity) {
                  this.form.patchValue({ city: matchedCity.code });
                }
                this.form.patchValue({ barangay: barangayName, address: addressLine });
                this.form.get('barangay')?.enable({ emitEvent: false });
                this.form.get('address')?.enable({ emitEvent: false });
                this.cdr.detectChanges();
              },
            });
          } else {
            tryNextRegion(regionIndex + 1);
          }
        },
      });
    };

    tryNextRegion(0);
  }

  /** Load cities directly from a region (NCR-type) and match city/barangay. */
  private _loadRegionCitiesAndMatch(
    region: Psgc,
    cityName: string,
    barangayName: string,
    addressLine: string
  ): void {
    this.regionHasProvinces.set(false);
    this.provinces.set([]);
    this.form.get('province')?.disable({ emitEvent: false });
    this.form.patchValue({ province: null });
    this.form.get('province')?.clearValidators();
    this.form.get('province')?.updateValueAndValidity({ emitEvent: false });

    this.addressApi.getRegionCitiesMunicipalities(region.code).subscribe({
      next: (cities) => {
        this.cities.set(cities);
        this.form.get('city')?.enable({ emitEvent: false });
        const matchedCity = cities.find(
          (c) => c.name.toLowerCase() === cityName.toLowerCase()
        );
        if (matchedCity) {
          this.form.patchValue({ city: matchedCity.code });
        }
        this.form.patchValue({ barangay: barangayName, address: addressLine });
        this.form.get('barangay')?.enable({ emitEvent: false });
        this.form.get('address')?.enable({ emitEvent: false });
        this.cdr.detectChanges();
      },
    });
  }

  onSearchModalHide() {
    this.showSearchModal.set(false);
  }

  items = signal<QuotationItem[]>([]);

  onRegionChange(regionCode: string | null): void {
    // Reset all dependent fields
    this.form.patchValue({ province: null, city: null, barangay: '', address: '' });
    this.provinces.set([]);
    this.cities.set([]);

    const provinceCtrl = this.form.get('province');
    const cityCtrl = this.form.get('city');
    const barangayCtrl = this.form.get('barangay');
    const addressCtrl = this.form.get('address');

    cityCtrl?.disable({ emitEvent: false });
    barangayCtrl?.disable({ emitEvent: false });
    addressCtrl?.disable({ emitEvent: false });

    if (!regionCode) {
      provinceCtrl?.disable({ emitEvent: false });
      this.regionHasProvinces.set(true);
      return;
    }

    this.addressApi.getRegionProvinces(regionCode)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (provinces) => {
          if (provinces.length > 0) {
            // Normal region: has provinces
            this.regionHasProvinces.set(true);
            this.provinces.set(provinces);
            provinceCtrl?.setValidators(Validators.required);
            provinceCtrl?.enable({ emitEvent: false });
          } else {
            // NCR-type: no provinces — load cities directly from region
            this.regionHasProvinces.set(false);
            this.provinces.set([]);
            provinceCtrl?.clearValidators();
            provinceCtrl?.disable({ emitEvent: false });
            provinceCtrl?.updateValueAndValidity({ emitEvent: false });

            this.addressApi.getRegionCitiesMunicipalities(regionCode)
              .pipe(takeUntilDestroyed(this.destroyRef))
              .subscribe({
                next: (cities) => {
                  this.cities.set(cities);
                  cityCtrl?.enable({ emitEvent: false });
                  this.cdr.detectChanges();
                },
                error: () => this.messageService.add({
                  severity: 'error', summary: 'Error',
                  detail: 'Failed to load cities. Please try again.', life: 4000,
                }),
              });
          }
          this.cdr.detectChanges();
        },
        error: () => this.messageService.add({
          severity: 'error', summary: 'Error',
          detail: 'Failed to load region data. Please try again.', life: 4000,
        }),
      });
  }

  onProvinceChange(provinceCode: string | null): void {
    this.form.patchValue({ city: null, barangay: '', address: '' });
    this.cities.set([]);

    const cityCtrl = this.form.get('city');
    const barangayCtrl = this.form.get('barangay');
    const addressCtrl = this.form.get('address');

    cityCtrl?.disable({ emitEvent: false });
    barangayCtrl?.disable({ emitEvent: false });
    addressCtrl?.disable({ emitEvent: false });

    if (!provinceCode) return;

    this.addressApi.getCitiesMunicipalities(provinceCode)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.cities.set(data);
          cityCtrl?.enable({ emitEvent: false });
          this.cdr.detectChanges();
        },
        error: () => this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load cities. Please try again.',
          life: 4000,
        }),
      });
  }

  onCityChange(cityCode: string | null): void {
    this.form.patchValue({ barangay: '', address: '' });

    const barangayCtrl = this.form.get('barangay');
    const addressCtrl = this.form.get('address');

    if (!cityCode) {
      barangayCtrl?.disable({ emitEvent: false });
      addressCtrl?.disable({ emitEvent: false });
      return;
    }

    // Barangay and address are free-text — just unlock them
    barangayCtrl?.enable({ emitEvent: false });
    addressCtrl?.enable({ emitEvent: false });
    this.cdr.detectChanges();
  }

  onFulfillmentSelected(selection: FulfillmentSelection) {
    if (selection.method === 'pickup') {
      this.form.patchValue({
        shippingMethod: DeliveryMethod.PICKUP,
        warehouseId: selection.id,
      });
      this.form.get('deliveryCharge')?.clearValidators();
      this.form.get('deliveryCharge')?.setValue(0);
      this.form.get('deliveryCharge')?.updateValueAndValidity();
    } else {
      // Only update the shipping method — do NOT overwrite the structured
      // address fields (address, barangay, city, province) with the
      // concatenated label string from the modal.
      this.form.patchValue({
        shippingMethod: DeliveryMethod.DELIVERY,
      });
      this.form.get('deliveryCharge')?.setValidators([Validators.required, Validators.min(0)]);
      if (this.form.get('deliveryCharge')?.value === 0) {
        this.form.get('deliveryCharge')?.setValue(null);
      }
      this.form.get('deliveryCharge')?.updateValueAndValidity();
    }
    this.showFulfillmentModal.set(false);
  }

  onChangeFulfillment() {
    this.showFulfillmentModal.set(true);
  }

  customerSuggestions: string[] = [];
  salesManagerOptions = ['John Smith', 'Maria Santos', 'Carlos Reyes', 'Anna Cruz', 'Robert Lim'];

  get currentFormAddress(): { addressLine: string; cityMunicipality: string; province: string } | null {
    const rawVal = this.form.getRawValue();
    if (!rawVal.address && !rawVal.city && !rawVal.province && !rawVal.region) return null;
    const selectedCity = this.cities().find((c) => c.code === rawVal.city);
    const selectedProvince = this.provinces().find((p) => p.code === rawVal.province);
    const selectedRegion = this.regions().find((r) => r.code === rawVal.region);
    return {
      addressLine: rawVal.address || '',
      cityMunicipality: selectedCity?.name ?? rawVal.city ?? '',
      province: selectedProvince?.name ?? selectedRegion?.name ?? rawVal.province ?? '',
    };
  }

  get isFormReady(): boolean {
    return this.form.valid && this.items().length > 0;
  }

  isInvalid(field: string): boolean {
    const c = this.form.get(field);
    return !!(c && c.invalid && c.touched);
  }

  getError(field: string): string {
    const c = this.form.get(field);
    if (!c || !c.errors || !c.touched) return '';
    if (c.errors['required']) return 'This field is required.';
    if (c.errors['pattern']) {
      if (field === 'contactNo') return 'Enter a valid 10-11 digit number.';
    }
    if (c.errors['email']) return 'Enter a valid email address.';
    if (c.errors['min']) return 'Cannot be a negative value.';
    return 'Invalid value.';
  }

  searchCustomer(event: AutoCompleteCompleteEvent) {
    const mockCustomers = ['Juan Dela Cruz', 'Kim Santos', 'Maria Reyes'];
    this.customerSuggestions = mockCustomers.filter(c =>
      c.toLowerCase().includes(event.query.toLowerCase())
    );
  }
  onItemAdded(item: SelectedItem) {
    this.items.update(prev => [
      ...prev,
      {
        variationId: item.variationId,
        qty: item.qty,
        description: item.description,
        unit: 'pcs',
        unitPrice: item.unitPrice,
        discountPrice: 0,
        supply: item.supply,
      },
    ]);
  }

  removeItem(index: number) {
    this.items.update(prev => prev.filter((_, i) => i !== index));
  }

  getRowTotal(item: QuotationItem): number {
    const qty = item.qty ?? 0;
    const price = item.unitPrice ?? 0;
    const discount = item.discountPrice ?? 0;
    return qty * (price - discount);
  }

  getWarehouseName(id: string | null): string {
    if (!id) return 'Select Warehouse';
    return this.warehouses().find(w => w.id === id)?.name || 'Select Warehouse';
  }

  get subtotal(): number {
    return this.items().reduce((sum, item) => sum + this.getRowTotal(item), 0);
  }

  get totalDiscount(): number {
    return this.items().reduce((sum, item) => {
      return sum + (item.qty ?? 0) * (item.discountPrice ?? 0);
    }, 0);
  }

  get vat(): number {
    return this.subtotal * 0.12;
  }

  get grandTotal(): number {
    const delivery = Number(this.form.get('deliveryCharge')?.value) || 0;
    return this.subtotal + this.vat + delivery;
  }

  onCreateCustomer() {
    this.showCreateCustomerDialog = true;
    this.showSearchModal.set(false);
  }


  onBack() {
    if (!this.form.dirty && this.items().length === 0) {
      this.router.navigate(['orders']);
      return;
    }

    this.confirmationService.confirm({
      message: 'Are you sure you want to go back? All entered information will be lost.',
      header: 'Leave this page?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, go back',
      rejectLabel: 'Stay',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => this.router.navigate(['orders']),
    });
  }

  onCancel() {
    if (!this.form.dirty && this.items().length === 0) {
      this.router.navigate(['orders']);
      return;
    }

    this.confirmationService.confirm({
      message: 'Are you sure you want to cancel? All entered information will be lost.',
      header: 'Discard Changes?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, discard',
      rejectLabel: 'Keep editing',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => this.router.navigate(['orders']),
    });
  }

  onCreateQuotation() {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.messageService.add({
        severity: 'error',
        summary: 'Validation Error',
        detail: 'Please fill in all required fields.',
        life: 4000,
      });
      return;
    }

    if (this.items().length === 0) {
       this.messageService.add({
        severity: 'error',
        summary: 'Validation Error',
        detail: 'Please add at least one item.',
        life: 4000,
      });
      return;
    }

    const rawVal = this.form.getRawValue();

    // Province: use selected province name, or fall back to region name for NCR-type regions
    const selectedProvince = this.provinces().find((p) => p.code === rawVal.province);
    const selectedRegion = this.regions().find((r) => r.code === rawVal.region);
    const provinceName = selectedProvince?.name ?? selectedRegion?.name ?? rawVal.province ?? '';

    // Resolve city code → name
    const selectedCity = this.cities().find((c) => c.code === rawVal.city);
    const cityName = selectedCity?.name ?? rawVal.city ?? '';

    const barangayName = rawVal.barangay ?? '';
    const addressLine = rawVal.address ?? '';

    rawVal.socials.forEach((s: SocialFormValue, index: number) => {
       if (s.platform) {
         this.socials.at(index).patchValue({ platform: this._normalizePlatform(s.platform) }, { emitEvent: false });
       }
    });

    // Re-get raw value after normalization
    const normalizedVal = this.form.getRawValue();

    const req: QuotationCreateRequest = {
      customerId: normalizedVal.customerProfile,
      warehouseId: normalizedVal.warehouseId,
      shippingAddress: `${addressLine}, ${barangayName}, ${cityName}, ${provinceName}`,
      billingAddress: `${addressLine}, ${barangayName}, ${cityName}, ${provinceName}`,
      addressLine: addressLine,
      barangay: barangayName,
      cityMunicipality: cityName,
      province: provinceName,
      customerEmail: normalizedVal.customerEmail || undefined,
      customerPhone: normalizedVal.contactNo,
      shippingMethod: normalizedVal.shippingMethod,
      socials: (normalizedVal.socials as SocialFormValue[]).map((s: SocialFormValue) => ({
        platform: s.platform as SocialPlatform,
        url: s.url
      })).filter((s) => s.platform && s.url),
      items: this.items().map(item => ({
        variationId: item.variationId,
        quantity: item.qty || 1,
        supply: item.supply,
        customPrice: item.unitPrice || 0
      }))
    };

    this.quotationsApi.store(req).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Quotation Created',
          detail: 'The quotation has been created successfully.',
          life: 4000,
        });
        setTimeout(() => {
          this.router.navigate(['orders']);
        }, 1500);
      },
      error: () => {
         this.messageService.add({
          severity: 'error',
          summary: 'Creation Failed',
          detail: 'Failed to create quotation. Please try again.',
          life: 4000,
        });
      }
    });
  }

  private _normalizePlatform(platform: string): SocialPlatform {
    const val = platform.toLowerCase().trim();
    const platforms = Object.values(SocialPlatform) as string[];
    if (platforms.includes(val)) return val as SocialPlatform;
    return SocialPlatform.OTHER;
  }
}
