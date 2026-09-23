import { HttpErrorResponse } from '@angular/common/http';
import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit, signal, effect, DestroyRef, ChangeDetectorRef } from '@angular/core';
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
import { TooltipModule } from 'primeng/tooltip';
import { ConfirmationService, MessageService } from 'primeng/api';
import { finalize } from 'rxjs/operators';
import { CreateCustomer } from '../../../customers/components/create-customer/create-customer';
import { phoneNumberValidator } from '../../../../shared/validators/phone.validator';
import { SelectedItem, SelectItems } from '../select-items/select-items';
import { CheckboxModule } from 'primeng/checkbox';
import { FormArray } from '@angular/forms';
import { SearchGuestCustomerModal } from '../../../customers/components/search-guest-customer-modal/search-guest-customer-modal';
import {
  FulfillmentMethodModal,
  FulfillmentSelection,
} from '../fulfillment-method-modal/fulfillment-method-modal';
import {
  GuestCustomerIndexResponse,

  SupplyType,
  DeliveryMethod,
  Psgc,
  PsgcCityMunicipality,
  SocialPlatform,
  CustomerProductDiscountStatus,
} from '@pentacore/models';
import { GuestCustomersApiService } from '../../../customers/services/guest-customers-api';
import { CustomerProductDiscountsApiService } from '../../../customers/services/customer-product-discounts-api';
import { AuthService } from '../../../../core/services/auth-service';
import { QuotationsApiService } from '../../services/quotations-api';
import { ShippingSettingsApiService } from '../../services/shipping-settings-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';

import { AddressApiService } from '../../../../shared/services/address-api';
import { GuestCustomerCreateRequest, QuotationCreateRequest } from '@pentacore/validators';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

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
    CheckboxModule,
    TooltipModule,
    CreateCustomer,
    SelectItems,
    SearchGuestCustomerModal,
    FulfillmentMethodModal,
  ],
  providers: [MessageService],
  templateUrl: './create-quotation-page.html',
  styleUrl: './create-quotation-page.scss',
})
export class CreateQuotationPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);

  private quotationsApi = inject(QuotationsApiService);
  private shippingSettingsApi = inject(ShippingSettingsApiService);
  private warehouseApi = inject(WarehouseApiService);
  private addressApi = inject(AddressApiService);
  private guestCustomersApi = inject(GuestCustomersApiService);
  private customerProductDiscountsApi = inject(CustomerProductDiscountsApiService);
  private destroyRef = inject(DestroyRef);
  private route = inject(ActivatedRoute);
  private cdr = inject(ChangeDetectorRef);
  private auth = inject(AuthService);

  warehouses = signal<{ id: string; name: string }[]>([]);
  provinces = signal<Psgc[]>([]);
  cities = signal<PsgcCityMunicipality[]>([]);
  isLoadingProvinces = signal(false);
  isLoadingCities = signal(false);
  selectedCustomer = signal<GuestCustomerIndexResponse | null>(null);
  customerDiscountsMap = signal<Map<number, number>>(new Map<number, number>());

  constructor() {
    effect(() => {
      const user = this.auth.currentUser();
      const userWarehouses = user?.accessContext?.warehouses ?? [];
      if (userWarehouses.length > 0) {
        this.warehouses.set(userWarehouses);
        if (!this.form.get('warehouseId')?.value && userWarehouses.length === 1) {
          this.form.patchValue({ warehouseId: userWarehouses[0].id });
        }
      } else if (user) {
        this.warehouseApi.getForFulfillment().subscribe({
          next: list => {
            const mapped = list.map(w => ({ id: w.id, name: w.name }));
            this.warehouses.set(mapped);
            if (!this.form.get('warehouseId')?.value && mapped.length === 1) {
              this.form.patchValue({ warehouseId: mapped[0].id });
            }
          },
          error: err => console.error('Failed to load warehouses', err),
        });
      }
    });
  }

  socialPlatformOptions = Object.values(SocialPlatform).map(val => ({
    label: val.charAt(0).toUpperCase() + val.slice(1),
    value: val,
    icon: this.getSocialIcon(val as SocialPlatform),
  }));

  getSocialIcon(platform: SocialPlatform): string {
    switch (platform) {
      case SocialPlatform.FACEBOOK:
        return 'pi-facebook';
      case SocialPlatform.INSTAGRAM:
        return 'pi-instagram';
      case SocialPlatform.TWITTER:
        return 'pi-twitter';
      case SocialPlatform.LINKEDIN:
        return 'pi-linkedin';
      case SocialPlatform.WHATSAPP:
        return 'pi-whatsapp';
      case SocialPlatform.TELEGRAM:
        return 'pi-telegram';
      case SocialPlatform.VIBER:
        return 'pi-phone';
      case SocialPlatform.WEBSITE:
        return 'pi-globe';
      default:
        return 'pi-link';
    }
  }

  ngOnInit(): void {
    this.titleService.setTitle(`Create Quotation | ${this.brandThemeService.companyName()}`);

    // Load all provinces on init (same pattern as store checkout)
    this.isLoadingProvinces.set(true);
    this.addressApi
      .getProvinces()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: data => {
          this.provinces.set(data);
          this.isLoadingProvinces.set(false);
        },
        error: () => {
          this.isLoadingProvinces.set(false);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to load provinces. Please refresh the page.',
            life: 5000,
          });
        },
      });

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

    const customerIdParam =
      this.route.snapshot.queryParamMap.get('customer_id') ||
      this.route.snapshot.queryParamMap.get('customerId');
    if (customerIdParam) {
      this.guestCustomersApi
        .get(customerIdParam)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: user => {
            if (user) {
              this.onCustomerSelected(user as unknown as GuestCustomerIndexResponse);
            }
          },
          error: () => {
            this.loadCustomerProductDiscounts(customerIdParam);
          },
        });
    }
  }

  private fb = inject(FormBuilder);
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

  showCreateCustomerDialog = false;
  showItemsDialog = signal(false);
  showSearchModal = signal(false);
  showFulfillmentModal = signal(false);
  isSubmitting = signal(false);

  form: FormGroup = this.fb.group({
    customerProfile: [''],
    warehouseId: ['', Validators.required],
    clientName: ['', Validators.required],
    companyName: [''],
    contactNo: ['', [Validators.required, phoneNumberValidator()]],
    customerEmail: ['', [Validators.required, Validators.email]],
    addressLine: ['', Validators.required],
    cityMunicipality: [null as PsgcCityMunicipality | null, Validators.required],
    province: [null as Psgc | null],
    deliveryCharge: [null, [Validators.required, Validators.min(0)]],
    shippingMethod: [DeliveryMethod.DELIVERY],
    vat: [true],
    socials: this.fb.array([]),
  });

  get socials(): FormArray {
    return this.form.get('socials') as FormArray;
  }

  addSocial() {
    this.socials.push(
      this.fb.group({
        platform: ['', Validators.required],
        url: ['', [Validators.required]],
      })
    );
  }

  removeSocial(index: number) {
    this.socials.removeAt(index);
  }

  onProvinceChange(province: Psgc | null): void {
    // Reset city when province changes
    this.form.patchValue({ cityMunicipality: null });
    this.cities.set([]);

    if (!province) {
      // Load all cities if province is cleared
      this.isLoadingCities.set(true);
      this.addressApi
        .getCitiesMunicipalities()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: data => {
            this.cities.set(data);
            this.isLoadingCities.set(false);
            this.cdr.detectChanges();
          },
          error: () => this.isLoadingCities.set(false),
        });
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
        error: () => {
          this.isLoadingCities.set(false);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to load cities. Please try again.',
            life: 4000,
          });
        },
      });
  }

  onCityChange(city: PsgcCityMunicipality | null): void {
    const matchedProvince = city?.provinceCode
      ? (this.provinces().find(p => p.code === city.provinceCode) ?? null)
      : null;
    this.form.patchValue({ province: matchedProvince }, { emitEvent: false });
  }

  onCustomerSelected(customer: GuestCustomerIndexResponse) {
    this.selectedCustomer.set(customer);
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
        this.socials.push(
          this.fb.group({
            platform: [s.platform, Validators.required],
            url: [s.url, [Validators.required]],
          })
        );
      });
    }

    // Populate address fields from the customer's shipping address
    if (customer.customerProfile?.shippingAddress) {
      const addr = customer.customerProfile.shippingAddress;
      this.form.patchValue({ addressLine: addr.addressLine || '' });

      const provinceName = addr.province || '';
      const cityName = addr.cityMunicipality || '';

      // Match province
      const matchedProvince = this.provinces().find(
        p => p.name.toLowerCase() === provinceName.toLowerCase()
      );

      if (matchedProvince) {
        this.form.patchValue({ province: matchedProvince });

        // Load cities for matched province, then match the city
        this.isLoadingCities.set(true);
        this.addressApi
          .getCitiesMunicipalities(matchedProvince.code)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: cities => {
              this.cities.set(cities);
              this.isLoadingCities.set(false);
              const matchedCity = cities.find(c => c.name.toLowerCase() === cityName.toLowerCase());
              if (matchedCity) {
                this.form.patchValue({ cityMunicipality: matchedCity });
              }
              this.cdr.detectChanges();
            },
            error: () => this.isLoadingCities.set(false),
          });
      } else if (cityName) {
        // Province not matched — try to find the city in all cities
        this.addressApi
          .getCitiesMunicipalities()
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: cities => {
              this.cities.set(cities);
              const matchedCity = cities.find(c => c.name.toLowerCase() === cityName.toLowerCase());
              if (matchedCity) {
                this.form.patchValue({ cityMunicipality: matchedCity });
                this.onCityChange(matchedCity);
              }
              this.cdr.detectChanges();
            },
          });
      }
    }

    // Immediately populate customer discounts if attached to the guest customer record
    const initialMap = new Map<number, number>();
    if (customer.customerProductDiscounts && customer.customerProductDiscounts.length > 0) {
      for (const d of customer.customerProductDiscounts) {
        const varId = Number(d.variationId);
        const price = Number(d.price);
        if (
          varId &&
          !isNaN(price) &&
          (d.status === CustomerProductDiscountStatus.APPROVED ||
            d.status === CustomerProductDiscountStatus.PENDING_ADJUSTMENT)
        ) {
          initialMap.set(varId, price);
        }
      }
      this.customerDiscountsMap.set(initialMap);
    }

    if (customer.id) {
      this.loadCustomerProductDiscounts(customer.id);
    } else {
      this.customerDiscountsMap.set(new Map<number, number>());
    }

    this.onSearchModalHide();
  }

  loadCustomerProductDiscounts(customerId: string): void {
    this.customerProductDiscountsApi
      .getDiscounts(customerId, { page: 1, page_size: 1000 })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: res => {
          const discountsMap = new Map<number, number>(this.customerDiscountsMap());
          (res.discounts ?? []).forEach(row => {
            const discount = row.customerProductDiscount;
            const varId = Number(row.id || discount?.variationId);
            if (
              discount &&
              varId &&
              (discount.status === CustomerProductDiscountStatus.APPROVED ||
                discount.status === CustomerProductDiscountStatus.PENDING_ADJUSTMENT) &&
              discount.price !== null &&
              discount.price !== undefined
            ) {
              discountsMap.set(varId, Number(discount.price));
            }
          });
          this.customerDiscountsMap.set(discountsMap);

          // Re-evaluate existing quotation items unit prices if customer discount applies
          if (this.items().length > 0) {
            this.items.update(currentItems =>
              currentItems.map(item => {
                const itemVarId = Number(item.variationId);
                if (discountsMap.has(itemVarId)) {
                  return {
                    ...item,
                    unitPrice: discountsMap.get(itemVarId)!,
                  };
                }
                return item;
              })
            );
          }
          this.cdr.detectChanges();
        },
        error: err => {
          console.error('Failed to load customer product discounts for quotation', err);
        },
      });
  }

  hasCustomerDiscount(variationId?: number | string | null): boolean {
    if (!variationId) return false;
    const varId = Number(variationId);
    return !isNaN(varId) && this.customerDiscountsMap().has(varId);
  }

  onSearchModalHide() {
    this.showSearchModal.set(false);
  }

  items = signal<QuotationItem[]>([]);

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
      const currentWh = this.form.get('warehouseId')?.value;
      if (!currentWh && this.warehouses().length > 0) {
        this.form.patchValue({ warehouseId: this.warehouses()[0].id });
      }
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

  enforceNonNegativeDeliveryCharge(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.value !== '' && Number(input.value) < 0) {
      this.form.get('deliveryCharge')?.setValue(0);
    }
  }

  onChangeFulfillment() {
    this.showFulfillmentModal.set(true);
  }

  isCalculatingShipping = signal<boolean>(false);
  shippingCalculationInfo = signal<{ zoneName: string; isDefault: boolean; cost: number } | null>(
    null
  );

  get canCalculateShippingFee(): boolean {
    const isDelivery = this.form.get('shippingMethod')?.value === DeliveryMethod.DELIVERY;
    const hasWarehouse = Boolean(this.form.get('warehouseId')?.value);
    const city = this.form.get('cityMunicipality')?.value as PsgcCityMunicipality | null;
    const hasCity = Boolean(city?.code);
    const hasItems = this.items().length > 0;
    return isDelivery && hasWarehouse && hasCity && hasItems;
  }

  get calculateShippingTooltip(): string {
    if (this.form.get('shippingMethod')?.value !== DeliveryMethod.DELIVERY) {
      return 'Select Company Delivery fulfillment method to calculate shipping fee.';
    }
    if (this.items().length === 0) {
      return 'Add at least one item to calculate shipping fee.';
    }
    if (!this.form.get('warehouseId')?.value) {
      return 'Select a fulfillment warehouse to calculate shipping fee.';
    }
    const city = this.form.get('cityMunicipality')?.value as PsgcCityMunicipality | null;
    if (!city?.code) {
      return 'Select a city/municipality to calculate shipping fee.';
    }
    return 'Auto-calculate delivery fee based on selected warehouse, destination city, and items';
  }

  onCalculateShippingFee(): void {
    if (!this.canCalculateShippingFee) return;

    const warehouseId = this.form.get('warehouseId')?.value;
    const city = this.form.get('cityMunicipality')?.value as PsgcCityMunicipality | null;
    const cityCode = city?.code;
    if (!warehouseId || !cityCode) return;

    const variationIds = this.items()
      .map((i) => i.variationId)
      .filter(Boolean);

    this.isCalculatingShipping.set(true);

    this.shippingSettingsApi
      .calculateFee({
        warehouseId,
        cityCode,
        variationIds,
      })
      .pipe(
        finalize(() => {
          this.isCalculatingShipping.set(false);
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: (res) => {
          this.form.get('deliveryCharge')?.setValue(res.cost);
          this.form.get('deliveryCharge')?.markAsDirty();
          this.form.get('deliveryCharge')?.updateValueAndValidity();

          this.shippingCalculationInfo.set({
            zoneName: res.zoneName,
            isDefault: res.isDefaultFallback,
            cost: res.cost,
          });

          this.messageService.add({
            severity: 'success',
            summary: 'Delivery Fee Calculated',
            detail: `₱${res.cost.toFixed(2)} applied from ${res.isDefaultFallback ? 'Default Rate' : res.zoneName}`,
          });
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Calculation Failed',
            detail:
              err?.error?.message ||
              'Unable to calculate shipping fee for this location and warehouse.',
          });
          this.cdr.markForCheck();
        },
      });
  }

  customerSuggestions: string[] = [];

  get currentFormAddress(): {
    addressLine: string;
    cityMunicipality: string;
    province: string;
  } | null {
    const rawVal = this.form.getRawValue();
    const city = rawVal.cityMunicipality as PsgcCityMunicipality | null;
    const province = rawVal.province as Psgc | null;
    if (!rawVal.addressLine && !city && !province) return null;
    return {
      addressLine: rawVal.addressLine || '',
      cityMunicipality: city?.name ?? '',
      province: province?.name ?? '',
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
    if (c.errors['invalidPhone'] || c.errors['pattern']) {
      if (field === 'contactNo') return 'Please enter a valid phone number.';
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

  onItemsAdded(items: SelectedItem[]) {
    const mapped = items.map(item => ({
      variationId: item.variationId,
      qty: item.qty,
      description: item.description,
      unit: item.unit || 'pcs',
      unitPrice: item.unitPrice,
      discountPrice: 0,
      supply: item.supply,
    }));
    this.items.update(prev => [...prev, ...mapped]);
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
    return this.form.get('vat')?.value ? this.subtotal * 0.12 : 0;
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

    this.confirmationService.confirm({
      header: 'Confirm Quotation',
      message: 'Create this quotation with the selected customer, fulfillment details, and items?',
      icon: 'pi pi-file-edit',
      acceptLabel: 'Create Quotation',
      rejectLabel: 'Review Again',
      acceptButtonStyleClass: 'p-button-primary',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => this.submitQuotation(),
    });
  }

  private submitQuotation(): void {
    this.isSubmitting.set(true);
    const rawVal = this.form.getRawValue();
    const selectedCity = rawVal.cityMunicipality as PsgcCityMunicipality | null;
    const selectedProvince = rawVal.province as Psgc | null;

    const cityName = selectedCity?.name ?? '';
    const provinceName = selectedProvince?.name ?? '';
    const addressLine = rawVal.addressLine ?? '';

    rawVal.socials.forEach((s: SocialFormValue, index: number) => {
      if (s.platform) {
        this.socials
          .at(index)
          .patchValue({ platform: this._normalizePlatform(s.platform) }, { emitEvent: false });
      }
    });

    // Re-get raw value after normalization
    const normalizedVal = this.form.getRawValue();

    const req: QuotationCreateRequest = {
      customerId: normalizedVal.customerProfile,
      warehouseId: normalizedVal.warehouseId,
      shippingAddress: [addressLine, cityName, provinceName].filter(Boolean).join(', ') || undefined,
      billingAddress: [addressLine, cityName, provinceName].filter(Boolean).join(', ') || undefined,
      addressLine: addressLine || undefined,
      cityMunicipality: cityName || undefined,
      cityMunicipalityCode: selectedCity?.code || undefined,
      cityCode: selectedCity?.code || undefined,
      province: provinceName || undefined,
      provinceCode: selectedProvince?.code || undefined,
      customerEmail: normalizedVal.customerEmail ? normalizedVal.customerEmail.trim() : undefined,
      customerPhone: normalizedVal.contactNo ? normalizedVal.contactNo.trim() : undefined,
      shippingMethod: normalizedVal.shippingMethod,
      deliveryCharge: Number(normalizedVal.deliveryCharge) || 0,
      vat: normalizedVal.vat ?? true,
      socials: (normalizedVal.socials as SocialFormValue[])
        .map((s: SocialFormValue) => ({
          platform: s.platform as SocialPlatform,
          url: s.url,
        }))
        .filter(s => s.platform && s.url),
      items: this.items().map(item => ({
        variationId: item.variationId,
        quantity: item.qty || 1,
        supply: item.supply,
        customPrice:
          item.unitPrice !== null && item.unitPrice !== undefined
            ? Number(item.unitPrice)
            : undefined,
        discountPrice:
          item.discountPrice !== null &&
          item.discountPrice !== undefined &&
          Number(item.discountPrice) > 0
            ? Number(item.discountPrice)
            : undefined,
      })),
    };

    const doStoreQuotation = (customerId: string) => {
      req.customerId = customerId;
      this.quotationsApi.store(req).subscribe({
        next: (res) => {
          this.messageService.add({
            severity: 'success',
            summary: 'Quotation Created',
            detail: 'The quotation has been created successfully.',
            life: 4000,
          });
          const resObj = res as { id?: string; data?: { id?: string } };
          const createdOrderId = resObj?.id || resObj?.data?.id;
          setTimeout(() => {
            if (createdOrderId) {
              this.router.navigate(['/orders', createdOrderId]);
            } else {
              this.router.navigate(['/orders']);
            }
          }, 1500);
        },
        error: (err: HttpErrorResponse) => {
          this.isSubmitting.set(false);
          this.messageService.add({
            severity: 'error',
            summary: 'Creation Failed',
            detail: err?.error?.message || 'Failed to create quotation. Please try again.',
            life: 4000,
          });
        },
      });
    };

    if (!normalizedVal.customerProfile) {
      const nameParts = (normalizedVal.clientName || '').trim().split(' ');
      const firstName = nameParts[0] || 'Guest';
      const lastName = nameParts.slice(1).join(' ') || 'Customer';

      const guestDto: GuestCustomerCreateRequest = {
        firstName,
        lastName,
        email: normalizedVal.customerEmail || undefined,
        contactNo: normalizedVal.contactNo || undefined,
        companyName: normalizedVal.companyName || undefined,
        addressLine: addressLine || undefined,
        cityMunicipality: cityName || undefined,
        province: provinceName || undefined,
        socials: req.socials ?? undefined,
      };

      this.guestCustomersApi.create(guestDto).subscribe({
        next: (createdUser: { id: string }) => {
          this.form.patchValue({ customerProfile: createdUser.id });
          doStoreQuotation(createdUser.id);
        },
        error: (err: HttpErrorResponse) => {
          this.isSubmitting.set(false);
          this.messageService.add({
            severity: 'error',
            summary: 'Guest Customer Creation Failed',
            detail: err?.error?.message || 'Failed to create guest customer profile.',
            life: 4000,
          });
        },
      });
    } else {
      doStoreQuotation(normalizedVal.customerProfile);
    }
  }

  private _normalizePlatform(platform: string): SocialPlatform {
    const val = platform.toLowerCase().trim();
    const platforms = Object.values(SocialPlatform) as string[];
    if (platforms.includes(val)) return val as SocialPlatform;
    return SocialPlatform.OTHER;
  }
}
