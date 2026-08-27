import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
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
import { forkJoin, Observable, of } from 'rxjs';
import { finalize } from 'rxjs/operators';
import {
  AssignedCityZoneDto,
  ItemClass,
  PermissionAction,
  Psgc,
  PsgcCityMunicipality,
  ShippingZoneDto,
  Warehouse,
} from '@pentacore/models';
import { ShippingZoneRateItem } from '@pentacore/validators';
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

interface ZoneInitialSnapshot {
  name: string;
  isActive: boolean;
  cityCodes: Set<string>;
  ratesMap: Record<string, { enabled: boolean; lightCost: number; heavyCost: number }>;
}

export type DetailsAssignmentFilterType = 'ALL' | 'IN_THIS_ZONE' | 'UNASSIGNED' | 'OTHER_ZONES';

@Component({
  selector: 'app-shipping-zone-details-page',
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
  providers: [MessageService, ConfirmationService],
  templateUrl: './shipping-zone-details-page.html',
  styleUrl: './shipping-zone-details-page.scss',
})
export class ShippingZoneDetailsPage implements OnInit {
  private route = inject(ActivatedRoute);
  protected router = inject(Router);
  private titleService = inject(Title);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);
  private addressApi = inject(AddressApiService);
  private warehouseApi = inject(WarehouseApiService);
  private shippingApi = inject(ShippingSettingsApiService);
  private cdr = inject(ChangeDetectorRef);
  protected authService = inject(AuthService);
  protected readonly brandThemeService = inject(BrandThemeService);

  readonly PermissionAction = PermissionAction;
  readonly ItemClass = ItemClass;

  zoneId = 0;
  zone: ShippingZoneDto | null = null;
  isLoadingData = true;
  isSaving = false;
  isDeleting = false;

  // Form State
  zoneName = '';
  isActive = true;

  warehouses: Warehouse[] = [];
  provinces: Psgc[] = [];
  provinceOptions: ProvinceOption[] = [];
  selectedProvinceCode: string | null = null;

  // All municipalities loaded from API
  allCities: PsgcCityMunicipality[] = [];
  cityLookupMap = new Map<string, PsgcCityMunicipality>();

  // Map of cityCode -> assigned zone in OTHER custom zones (excluding current zone)
  otherAssignedCitiesMap = new Map<string, AssignedCityZoneDto>();

  // Map of cityCode -> assigned in THIS zone
  selectedCitiesMap = new Map<string, PsgcCityMunicipality>();
  selectedCityCodesArray: string[] = [];

  // Warehouse Rates Map
  warehouseRatesMap: Record<string, WarehouseRateFormConfig> = {};

  // Dirty Tracking Snapshot
  initialSnapshot: ZoneInitialSnapshot | null = null;

  // Search & Filter
  citySearchQuery = '';
  assignmentFilter: DetailsAssignmentFilterType = 'ALL';
  gridLimit = 60;

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    const parsedId = Number(idParam);

    if (!parsedId || isNaN(parsedId)) {
      this.messageService.add({
        severity: 'error',
        summary: 'Invalid Route',
        detail: 'Invalid shipping zone identifier.',
      });
      this.router.navigate(['/orders/delivery-fees']);
      return;
    }

    this.zoneId = parsedId;
    this.loadData();
  }

  loadData(): void {
    this.isLoadingData = true;
    this.cdr.markForCheck();

    forkJoin({
      zone: this.shippingApi.getShippingZoneById(this.zoneId),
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
        next: ({ zone, warehouses, provinces, cities, assignedCities }) => {
          this.zone = zone;
          this.zoneName = zone.name || '';
          this.isActive = zone.isActive;

          this.titleService.setTitle(
            `${zone.name || 'Shipping Zone Details'} | ${this.brandThemeService.companyName()}`
          );

          this.warehouses = (warehouses || []).filter((w) => w.isActive);
          this.provinces = provinces || [];
          this.allCities = cities || [];

          this.cityLookupMap.clear();
          for (const c of this.allCities) {
            this.cityLookupMap.set(c.code, c);
          }

          // Separate assignments: other zones vs this zone
          this.otherAssignedCitiesMap.clear();
          for (const item of assignedCities || []) {
            if (item.zoneId !== this.zoneId) {
              this.otherAssignedCitiesMap.set(item.cityCode, item);
            }
          }

          // Populate current zone cities
          this.selectedCitiesMap.clear();
          for (const city of zone.cities || []) {
            this.selectedCitiesMap.set(city.code, city);
          }
          this.selectedCityCodesArray = Array.from(this.selectedCitiesMap.keys());

          this.provinceOptions = [
            { label: 'All Provinces & Regions', value: null },
            ...this.provinces.map((p) => ({
              label: p.name,
              value: p.code,
            })),
          ];

          // Initialize Warehouse Rates Map
          this.warehouseRatesMap = {};
          for (const wh of this.warehouses) {
            const lightRate = zone.rates?.find(
              (r) => r.warehouseId === wh.id && r.itemClass === ItemClass.LIGHT
            );
            const heavyRate = zone.rates?.find(
              (r) => r.warehouseId === wh.id && r.itemClass === ItemClass.HEAVY
            );

            if (zone.isDefault) {
              // Default zone always has active rates
              this.warehouseRatesMap[wh.id] = {
                enabled: true,
                lightCost: lightRate ? Number(lightRate.cost) : 0,
                heavyCost: heavyRate ? Number(heavyRate.cost) : 0,
              };
            } else {
              const hasConfiguredRate = Boolean(lightRate || heavyRate);
              this.warehouseRatesMap[wh.id] = {
                enabled: hasConfiguredRate,
                lightCost: lightRate ? Number(lightRate.cost) : 0,
                heavyCost: heavyRate ? Number(heavyRate.cost) : 0,
              };
            }
          }

          this.takeSnapshot();
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Load Error',
            detail: err?.error?.message || 'Failed to load shipping zone details.',
          });
          this.router.navigate(['/orders/delivery-fees']);
        },
      });
  }

  private takeSnapshot(): void {
    const ratesMapCopy: Record<string, { enabled: boolean; lightCost: number; heavyCost: number }> = {};
    for (const [whId, config] of Object.entries(this.warehouseRatesMap)) {
      ratesMapCopy[whId] = { ...config };
    }

    this.initialSnapshot = {
      name: this.zoneName,
      isActive: this.isActive,
      cityCodes: new Set(this.selectedCitiesMap.keys()),
      ratesMap: ratesMapCopy,
    };
  }

  hasChanges(): boolean {
    if (!this.initialSnapshot) return false;

    // 1. Check Zone Name
    if (this.zoneName.trim() !== this.initialSnapshot.name.trim()) return true;

    // 2. Check Active Status
    if (this.isActive !== this.initialSnapshot.isActive) return true;

    // 3. Check Cities (for custom zones)
    if (!this.zone?.isDefault) {
      if (this.selectedCitiesMap.size !== this.initialSnapshot.cityCodes.size) return true;
      for (const code of this.selectedCitiesMap.keys()) {
        if (!this.initialSnapshot.cityCodes.has(code)) return true;
      }
    }

    // 4. Check Warehouse Rates
    for (const wh of this.warehouses) {
      const current = this.warehouseRatesMap[wh.id];
      const initial = this.initialSnapshot.ratesMap[wh.id];

      if (!current || !initial) return true;
      if (current.enabled !== initial.enabled) return true;
      if (current.enabled) {
        if (Number(current.lightCost) !== Number(initial.lightCost)) return true;
        if (Number(current.heavyCost) !== Number(initial.heavyCost)) return true;
      }
    }

    return false;
  }

  getOtherAssignedZone(cityCode: string): AssignedCityZoneDto | undefined {
    return this.otherAssignedCitiesMap.get(cityCode);
  }

  isCitySelected(code: string): boolean {
    return this.selectedCitiesMap.has(code);
  }

  isCityInThisZone(cityCode: string): boolean {
    return this.selectedCitiesMap.has(cityCode);
  }

  isCityInOtherZone(cityCode: string): boolean {
    return this.otherAssignedCitiesMap.has(cityCode);
  }

  setAssignmentFilter(filter: DetailsAssignmentFilterType): void {
    this.assignmentFilter = filter;
    this.gridLimit = 60;
    this.cdr.markForCheck();
  }

  get filteredCities(): PsgcCityMunicipality[] {
    let result = this.allCities;

    if (this.selectedProvinceCode) {
      result = result.filter((c) => c.provinceCode === this.selectedProvinceCode);
    }

    if (this.assignmentFilter === 'IN_THIS_ZONE') {
      result = result.filter((c) => this.selectedCitiesMap.has(c.code));
    } else if (this.assignmentFilter === 'UNASSIGNED') {
      result = result.filter(
        (c) => !this.selectedCitiesMap.has(c.code) && !this.otherAssignedCitiesMap.has(c.code)
      );
    } else if (this.assignmentFilter === 'OTHER_ZONES') {
      result = result.filter((c) => this.otherAssignedCitiesMap.has(c.code));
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
    return this.filteredCities.slice(0, this.gridLimit);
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
    if (this.zone?.isDefault) return; // Default zone cannot toggle off rates
    if (!this.warehouseRatesMap[whId]) return;
    this.warehouseRatesMap[whId].enabled = !this.warehouseRatesMap[whId].enabled;
    this.cdr.markForCheck();
  }

  discardChanges(): void {
    if (!this.initialSnapshot) return;

    this.zoneName = this.initialSnapshot.name;
    this.isActive = this.initialSnapshot.isActive;

    this.selectedCitiesMap.clear();
    for (const code of this.initialSnapshot.cityCodes) {
      const city = this.cityLookupMap.get(code);
      if (city) {
        this.selectedCitiesMap.set(code, city);
      }
    }
    this.selectedCityCodesArray = Array.from(this.selectedCitiesMap.keys());

    this.warehouseRatesMap = {};
    for (const [whId, config] of Object.entries(this.initialSnapshot.ratesMap)) {
      this.warehouseRatesMap[whId] = { ...config };
    }

    this.messageService.add({
      severity: 'info',
      summary: 'Changes Discarded',
      detail: 'Form has been reset to initial saved values.',
    });
    this.cdr.markForCheck();
  }

  onSave(): void {
    const trimmedName = this.zoneName.trim();

    if (!trimmedName) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Error',
        detail: 'Zone name cannot be empty.',
      });
      return;
    }

    if (!this.zone?.isDefault && this.selectedCitiesMap.size === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Error',
        detail: 'Please select at least one city/municipality for this shipping zone.',
      });
      return;
    }

    this.isSaving = true;
    this.cdr.markForCheck();

    const observables: Observable<unknown>[] = [];

    // 1. Metadata Update
    const nameChanged = trimmedName !== this.initialSnapshot?.name.trim();
    const activeChanged = this.isActive !== this.initialSnapshot?.isActive;

    if (nameChanged || activeChanged) {
      observables.push(
        this.shippingApi.updateShippingZone(this.zoneId, {
          name: trimmedName,
          isActive: this.isActive,
        })
      );
    }

    // 2. City Mappings Update (Custom Zone only)
    if (!this.zone?.isDefault) {
      const currentCodes = Array.from(this.selectedCitiesMap.keys());
      observables.push(this.shippingApi.setCities(this.zoneId, currentCodes));
    }

    // 3. Rates Update
    const ratesPayload: ShippingZoneRateItem[] = [];
    for (const wh of this.warehouses) {
      const config = this.warehouseRatesMap[wh.id];
      if (config && (config.enabled || this.zone?.isDefault)) {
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

    observables.push(this.shippingApi.updateRates(this.zoneId, ratesPayload));

    forkJoin(observables.length > 0 ? observables : [of(true)])
      .pipe(
        finalize(() => {
          this.isSaving = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: () => {
          this.messageService.add({
            severity: 'success',
            summary: 'Zone Updated',
            detail: 'Shipping zone settings and rates saved successfully.',
          });
          this.takeSnapshot();
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Save Failed',
            detail: err?.error?.message || 'Failed to save shipping zone changes. Please try again.',
          });
          this.cdr.markForCheck();
        },
      });
  }

  onDelete(): void {
    if (this.zone?.isDefault) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Action Not Allowed',
        detail: 'The default shipping zone cannot be deleted.',
      });
      return;
    }

    this.confirmationService.confirm({
      header: 'Delete Shipping Zone',
      message: `Are you sure you want to delete "${this.zoneName}"? Covered cities will automatically revert to standard default zone rates.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Delete Zone',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.isDeleting = true;
        this.cdr.markForCheck();

        this.shippingApi
          .deleteShippingZone(this.zoneId)
          .pipe(
            finalize(() => {
              this.isDeleting = false;
              this.cdr.markForCheck();
            })
          )
          .subscribe({
            next: () => {
              this.router.navigate(['/orders/delivery-fees'], { queryParams: { toast: 'deleted' } });
            },
            error: (err) => {
              this.messageService.add({
                severity: 'error',
                summary: 'Delete Failed',
                detail: err?.error?.message || 'Failed to delete shipping zone.',
              });
              this.cdr.markForCheck();
            },
          });
      },
    });
  }

  navigateToCreateZone(): void {
    this.router.navigate(['/orders/delivery-fees/create']);
  }

  navigateBack(): void {
    this.router.navigate(['/orders/delivery-fees']);
  }
}
