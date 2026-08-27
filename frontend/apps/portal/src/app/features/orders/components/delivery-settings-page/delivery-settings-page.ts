import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, inject, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SkeletonModule } from 'primeng/skeleton';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { forkJoin, Subject, Subscription } from 'rxjs';
import { debounceTime, finalize } from 'rxjs/operators';
import { ItemClass, PermissionAction, ShippingZoneDto, Warehouse } from '@pentacore/models';
import { ShippingZoneRateItem } from '@pentacore/validators';
import { AuthService } from '../../../../core/services/auth-service';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { ShippingSettingsApiService } from '../../services/shipping-settings-api';

interface WarehouseRateForm {
  lightCost: number;
  heavyCost: number;
}

@Component({
  selector: 'app-delivery-settings-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    InputTextModule,
    InputGroupModule,
    InputGroupAddonModule,
    InputNumberModule,
    SkeletonModule,
    ToastModule,
    ConfirmDialogModule,
    TooltipModule,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './delivery-settings-page.html',
  styleUrl: './delivery-settings-page.scss',
})
export class DeliverySettingsPage implements OnInit, OnDestroy {
  private titleService = inject(Title);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);
  private shippingApi = inject(ShippingSettingsApiService);
  private warehouseApi = inject(WarehouseApiService);
  private cdr = inject(ChangeDetectorRef);
  protected authService = inject(AuthService);
  protected readonly brandThemeService = inject(BrandThemeService);

  readonly PermissionAction = PermissionAction;
  readonly ItemClass = ItemClass;

  isLoading = true;
  isLoadingZones = false;
  isSavingDefaultRates = false;
  isDefaultZoneExpanded = false;

  defaultZone: ShippingZoneDto | null = null;
  customZones: ShippingZoneDto[] = [];
  warehouses: Warehouse[] = [];

  // Warehouse ID -> Rate form
  defaultRatesMap: Record<string, WarehouseRateForm> = {};
  initialDefaultRatesMap: Record<string, WarehouseRateForm> = {};

  searchQuery = '';
  private searchSubject = new Subject<void>();
  private searchSub?: Subscription;

  hasRatesChanged(): boolean {
    if (!this.warehouses.length) return false;
    for (const wh of this.warehouses) {
      const current = this.defaultRatesMap[wh.id];
      const initial = this.initialDefaultRatesMap[wh.id];
      if (!current || !initial) continue;
      if (
        Number(current.lightCost) !== Number(initial.lightCost) ||
        Number(current.heavyCost) !== Number(initial.heavyCost)
      ) {
        return true;
      }
    }
    return false;
  }

  ngOnInit(): void {
    this.titleService.setTitle(`Delivery Settings | ${this.brandThemeService.companyName()}`);
    this.loadData();

    this.searchSub = this.searchSubject.pipe(debounceTime(300)).subscribe(() => {
      this.loadCustomZones();
    });

    const toast = this.route.snapshot.queryParamMap.get('toast');
    if (toast === 'created') {
      setTimeout(() => {
        this.messageService.add({
          severity: 'success',
          summary: 'Shipping Zone Created',
          detail: 'The custom shipping zone has been created successfully.',
          life: 4000,
        });
      }, 300);
      this.router.navigate([], { replaceUrl: true });
    } else if (toast === 'updated') {
      setTimeout(() => {
        this.messageService.add({
          severity: 'success',
          summary: 'Shipping Zone Updated',
          detail: 'The shipping zone has been updated successfully.',
          life: 4000,
        });
      }, 300);
      this.router.navigate([], { replaceUrl: true });
    }
  }

  ngOnDestroy(): void {
    this.searchSub?.unsubscribe();
  }

  toggleDefaultZoneExpand(): void {
    this.isDefaultZoneExpanded = !this.isDefaultZoneExpanded;
    this.cdr.markForCheck();
  }

  loadData(): void {
    this.isLoading = true;
    this.cdr.markForCheck();

    forkJoin({
      zones: this.shippingApi.getShippingZones({ pageSize: 100 }),
      warehouses: this.warehouseApi.getAll(),
    })
      .pipe(
        finalize(() => {
          this.isLoading = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: ({ zones, warehouses }) => {
          this.warehouses = warehouses.filter((w) => w.isActive);
          const allZones = zones.data || [];

          this.defaultZone = allZones.find((z) => z.isDefault) || null;
          this.customZones = allZones.filter((z) => !z.isDefault);

          this.buildDefaultRatesMap();
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Load Error',
            detail: err?.error?.message || 'Failed to load shipping settings and warehouses.',
          });
          this.cdr.markForCheck();
        },
      });
  }

  loadCustomZones(): void {
    this.isLoadingZones = true;
    this.cdr.markForCheck();

    this.shippingApi
      .getShippingZones({
        query: this.searchQuery.trim() || undefined,
        pageSize: 100,
      })
      .pipe(
        finalize(() => {
          this.isLoadingZones = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: (res) => {
          const allZones = res.data || [];
          this.customZones = allZones.filter((z) => !z.isDefault);
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Search Error',
            detail: err?.error?.message || 'Failed to search shipping zones.',
          });
          this.cdr.markForCheck();
        },
      });
  }

  onSearchInput(): void {
    this.searchSubject.next();
  }

  private buildDefaultRatesMap(): void {
    this.defaultRatesMap = {};

    for (const wh of this.warehouses) {
      const lightRate = this.defaultZone?.rates?.find(
        (r) => r.warehouseId === wh.id && r.itemClass === ItemClass.LIGHT
      );
      const heavyRate = this.defaultZone?.rates?.find(
        (r) => r.warehouseId === wh.id && r.itemClass === ItemClass.HEAVY
      );

      this.defaultRatesMap[wh.id] = {
        lightCost: lightRate ? Number(lightRate.cost) : 0,
        heavyCost: heavyRate ? Number(heavyRate.cost) : 0,
      };
    }

    this.initialDefaultRatesMap = JSON.parse(JSON.stringify(this.defaultRatesMap));
  }

  onSaveDefaultRates(): void {
    if (!this.defaultZone || !this.hasRatesChanged()) return;

    this.isSavingDefaultRates = true;
    this.cdr.markForCheck();

    const ratesPayload: ShippingZoneRateItem[] = [];

    for (const wh of this.warehouses) {
      const config = this.defaultRatesMap[wh.id] || { lightCost: 0, heavyCost: 0 };

      ratesPayload.push({
        warehouseId: wh.id,
        itemClass: ItemClass.LIGHT,
        cost: Number(config.lightCost ?? 0),
      });

      ratesPayload.push({
        warehouseId: wh.id,
        itemClass: ItemClass.HEAVY,
        cost: Number(config.heavyCost ?? 0),
      });
    }

    this.shippingApi
      .updateRates(this.defaultZone.id, ratesPayload)
      .pipe(
        finalize(() => {
          this.isSavingDefaultRates = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: (res) => {
          this.defaultZone = res;
          this.buildDefaultRatesMap();
          this.messageService.add({
            severity: 'success',
            summary: 'Default Rates Saved',
            detail: 'Default fallback shipping rates have been updated successfully.',
          });
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Save Failed',
            detail: err?.error?.message || 'Failed to update default shipping rates.',
          });
          this.cdr.markForCheck();
        },
      });
  }

  onDeleteCustomZone(zone: ShippingZoneDto): void {
    this.confirmationService.confirm({
      message: `Are you sure you want to delete "${zone.name}"? Cities assigned to this zone will revert to the default shipping rates.`,
      header: 'Delete Shipping Zone',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => {
        this.shippingApi.deleteShippingZone(zone.id).subscribe({
          next: () => {
            this.customZones = this.customZones.filter((z) => z.id !== zone.id);
            this.messageService.add({
              severity: 'success',
              summary: 'Zone Deleted',
              detail: `Shipping zone "${zone.name}" was successfully deleted.`,
            });
            this.cdr.markForCheck();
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

  navigateToCreate(): void {
    this.router.navigate(['/orders/delivery-fees/create']);
  }

  navigateToDetails(zoneId: number): void {
    this.router.navigate(['/orders/delivery-fees', zoneId]);
  }
}
