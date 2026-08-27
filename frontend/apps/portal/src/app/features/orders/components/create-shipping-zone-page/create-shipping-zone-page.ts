import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { SelectModule } from 'primeng/select';
import { SkeletonModule } from 'primeng/skeleton';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { forkJoin } from 'rxjs';
import { finalize } from 'rxjs/operators';
import {
  AssignedCityZoneDto,
  ItemClass,
  PermissionAction,
  Psgc,
  PsgcCityMunicipality,
  Warehouse,
} from '@pentacore/models';
import { ShippingZoneCreateRequest, ShippingZoneRateItem } from '@pentacore/validators';
import { AuthService } from '../../../../core/services/auth-service';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import { AddressApiService } from '../../../../shared/services/address-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { ShippingSettingsApiService } from '../../services/shipping-settings-api';

interface WarehouseRateFormConfig {
  enabled: boolean;
  lightCost: number;
  heavyCost: number;
}

interface ProvinceOption {
  label: string;
  value: string | null;
}

export type AssignmentFilterType = 'ALL' | 'UNASSIGNED' | 'ASSIGNED';

@Component({
  selector: 'app-create-shipping-zone-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    InputTextModule,
    InputGroupModule,
    InputGroupAddonModule,
    InputNumberModule,
    SelectModule,
    MultiSelectModule,
    CheckboxModule,
    SkeletonModule,
    ToastModule,
    ConfirmDialogModule,
    TooltipModule,
  ],
  providers: [MessageService],
  templateUrl: './create-shipping-zone-page.html',
  styleUrl: './create-shipping-zone-page.scss',
})
export class CreateShippingZonePage implements OnInit {
  private titleService = inject(Title);
  private router = inject(Router);
  private messageService = inject(MessageService);
  private addressApi = inject(AddressApiService);
  private warehouseApi = inject(WarehouseApiService);
  private shippingApi = inject(ShippingSettingsApiService);
  private cdr = inject(ChangeDetectorRef);
  protected authService = inject(AuthService);
  protected readonly brandThemeService = inject(BrandThemeService);

  readonly PermissionAction = PermissionAction;
  readonly ItemClass = ItemClass;

  // Form State
  zoneName = '';
  isActive = true;
  isSubmitting = false;
  isLoadingData = true;

  warehouses: Warehouse[] = [];
  provinces: Psgc[] = [];
  provinceOptions: ProvinceOption[] = [];
  selectedProvinceCode: string | null = null;

  // All municipalities loaded from API
  allCities: PsgcCityMunicipality[] = [];

  // O(1) lookup map for cities
  cityLookupMap = new Map<string, PsgcCityMunicipality>();

  // Map of cityCode -> currently assigned shipping zone
  assignedCitiesMap = new Map<string, AssignedCityZoneDto>();

  // Selected cities tracking
  selectedCitiesMap = new Map<string, PsgcCityMunicipality>();
  selectedCityCodesArray: string[] = [];

  // Search, Assignment Filter & Windowing
  citySearchQuery = '';
  assignmentFilter: AssignmentFilterType = 'ALL';
  gridLimit = 60;

  // Warehouse ID -> Rate configuration
  warehouseRatesMap: Record<string, WarehouseRateFormConfig> = {};

  ngOnInit(): void {
    this.titleService.setTitle(`Create Shipping Zone | ${this.brandThemeService.companyName()}`);
    this.loadInitialData();
  }

  loadInitialData(): void {
    this.isLoadingData = true;
    this.cdr.markForCheck();

    forkJoin({
      warehouses: this.warehouseApi.getAll(),
      provinces: this.addressApi.getProvinces(),
      cities: this.addressApi.getCitiesMunicipalities(),
      assignedCities: this.shippingApi.getAssignedCities(),
    })
      .pipe(
        finalize(() => {
          this.isLoadingData = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: ({ warehouses, provinces, cities, assignedCities }) => {
          this.warehouses = (warehouses || []).filter((w) => w.isActive);
          this.provinces = provinces || [];
          this.allCities = cities || [];

          this.cityLookupMap.clear();
          for (const c of this.allCities) {
            this.cityLookupMap.set(c.code, c);
          }

          this.assignedCitiesMap.clear();
          for (const item of assignedCities || []) {
            this.assignedCitiesMap.set(item.cityCode, item);
          }

          this.provinceOptions = [
            { label: 'All Provinces & Regions', value: null },
            ...this.provinces.map((p) => ({
              label: p.name,
              value: p.code,
            })),
          ];

          this.warehouseRatesMap = {};
          for (const wh of this.warehouses) {
            this.warehouseRatesMap[wh.id] = {
              enabled: true,
              lightCost: 0,
              heavyCost: 0,
            };
          }

          this.cdr.markForCheck();
        },
        error: (err) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Load Error',
            detail: err?.error?.message || 'Failed to load location and shipping zone data.',
          });
          this.cdr.markForCheck();
        },
      });
  }

  getAssignedZone(cityCode: string): AssignedCityZoneDto | undefined {
    return this.assignedCitiesMap.get(cityCode);
  }

  isCityAssigned(cityCode: string): boolean {
    return this.assignedCitiesMap.has(cityCode);
  }

  setAssignmentFilter(filter: AssignmentFilterType): void {
    this.assignmentFilter = filter;
    this.gridLimit = 60;
    this.cdr.markForCheck();
  }

  get filteredCities(): PsgcCityMunicipality[] {
    let result = this.allCities;

    if (this.selectedProvinceCode) {
      result = result.filter((c) => c.provinceCode === this.selectedProvinceCode);
    }

    if (this.assignmentFilter === 'UNASSIGNED') {
      result = result.filter((c) => !this.assignedCitiesMap.has(c.code));
    } else if (this.assignmentFilter === 'ASSIGNED') {
      result = result.filter((c) => this.assignedCitiesMap.has(c.code));
    }

    const query = this.citySearchQuery.trim().toLowerCase();
    if (query) {
      result = result.filter((c) => {
        const nameMatch = c.name?.toLowerCase().includes(query);
        const provMatch = c.province?.toLowerCase().includes(query);
        return nameMatch || provMatch;
      });
    }

    return result;
  }

  get visibleGridCities(): PsgcCityMunicipality[] {
    const list = this.filteredCities;
    if (this.selectedProvinceCode || this.citySearchQuery.trim() || this.assignmentFilter !== 'ALL') {
      return list.slice(0, this.gridLimit);
    }
    return list.slice(0, this.gridLimit);
  }

  get hasMoreGridCities(): boolean {
    return this.filteredCities.length > this.gridLimit;
  }

  loadMoreCities(): void {
    this.gridLimit += 60;
    this.cdr.markForCheck();
  }

  onGridScroll(event: Event): void {
    const target = event.target as HTMLElement;
    if (!target) return;
    const nearBottom = target.scrollTop + target.clientHeight >= target.scrollHeight - 150;
    if (nearBottom && this.hasMoreGridCities) {
      this.loadMoreCities();
    }
  }

  isCitySelected(code: string): boolean {
    return this.selectedCitiesMap.has(code);
  }

  onMultiSelectCityChange(codes: string[]): void {
    this.selectedCitiesMap.clear();
    for (const code of codes || []) {
      const city = this.cityLookupMap.get(code);
      if (city) {
        this.selectedCitiesMap.set(code, city);
      }
    }
    this.selectedCityCodesArray = Array.from(this.selectedCitiesMap.keys());
    this.cdr.markForCheck();
  }

  toggleCity(city: PsgcCityMunicipality): void {
    if (this.selectedCitiesMap.has(city.code)) {
      this.selectedCitiesMap.delete(city.code);
    } else {
      this.selectedCitiesMap.set(city.code, city);
    }
    this.selectedCityCodesArray = Array.from(this.selectedCitiesMap.keys());
    this.cdr.markForCheck();
  }

  selectAllFiltered(): void {
    const list = this.filteredCities;
    for (const city of list) {
      this.selectedCitiesMap.set(city.code, city);
    }
    this.selectedCityCodesArray = Array.from(this.selectedCitiesMap.keys());
    this.cdr.markForCheck();
  }

  deselectAllFiltered(): void {
    const list = this.filteredCities;
    for (const city of list) {
      this.selectedCitiesMap.delete(city.code);
    }
    this.selectedCityCodesArray = Array.from(this.selectedCitiesMap.keys());
    this.cdr.markForCheck();
  }

  clearAllSelected(): void {
    this.selectedCitiesMap.clear();
    this.selectedCityCodesArray = [];
    this.cdr.markForCheck();
  }

  getSelectedCitiesList(): PsgcCityMunicipality[] {
    return Array.from(this.selectedCitiesMap.values());
  }

  removeSelectedCity(code: string): void {
    this.selectedCitiesMap.delete(code);
    this.selectedCityCodesArray = Array.from(this.selectedCitiesMap.keys());
    this.cdr.markForCheck();
  }

  onProvinceChange(): void {
    this.gridLimit = 60;
    this.cdr.markForCheck();
  }

  onCitySearchInput(): void {
    this.gridLimit = 60;
    this.cdr.markForCheck();
  }

  toggleWarehouseRates(whId: string): void {
    if (!this.warehouseRatesMap[whId]) return;
    this.warehouseRatesMap[whId].enabled = !this.warehouseRatesMap[whId].enabled;
    this.cdr.markForCheck();
  }

  onSubmit(): void {
    const trimmedName = this.zoneName.trim();

    if (!trimmedName) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Error',
        detail: 'Please enter a shipping zone name.',
      });
      return;
    }

    if (this.selectedCitiesMap.size === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Error',
        detail: 'Please select at least one city or municipality to cover with this shipping zone.',
      });
      return;
    }

    const ratesPayload: ShippingZoneRateItem[] = [];

    for (const wh of this.warehouses) {
      const config = this.warehouseRatesMap[wh.id];
      if (config && config.enabled) {
        ratesPayload.push({
          warehouseId: wh.id,
          itemClass: ItemClass.LIGHT,
          cost: Number(config.lightCost || 0),
        });

        ratesPayload.push({
          warehouseId: wh.id,
          itemClass: ItemClass.HEAVY,
          cost: Number(config.heavyCost || 0),
        });
      }
    }

    const payload: ShippingZoneCreateRequest = {
      name: trimmedName,
      isActive: this.isActive,
      cityCodes: Array.from(this.selectedCitiesMap.keys()),
      rates: ratesPayload.length > 0 ? ratesPayload : undefined,
    };

    this.isSubmitting = true;
    this.cdr.markForCheck();

    this.shippingApi
      .createShippingZone(payload)
      .pipe(
        finalize(() => {
          this.isSubmitting = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: () => {
          this.router.navigate(['/orders/delivery-fees'], { queryParams: { toast: 'created' } });
        },
        error: (err) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Creation Failed',
            detail: err?.error?.message || 'Failed to create shipping zone. Please review your inputs.',
          });
          this.cdr.markForCheck();
        },
      });
  }

  navigateBack(): void {
    this.router.navigate(['/orders/delivery-fees']);
  }
}
