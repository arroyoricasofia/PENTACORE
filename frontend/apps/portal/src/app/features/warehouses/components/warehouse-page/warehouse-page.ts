import { Title } from '@angular/platform-browser';
import { ChangeDetectorRef, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { ToastModule } from 'primeng/toast';
import { MessageModule } from 'primeng/message';
import { MessageService } from 'primeng/api';
import { Subject, Subscription } from 'rxjs';
import { debounceTime } from 'rxjs/operators';
import { WarehouseApiService } from '../../services/warehouse-api';
import { WarehouseIndexParams } from '@pentacore/validators';
import { Warehouse as WarehouseModel, PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';

export interface WarehouseListItem {
  id: string;
  name: string;
  code: string;
  address: string;
  status: 'Operational' | 'Offline';
  releases: number;
  isDefault?: boolean;
}
@Component({
  selector: 'app-warehouse-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    InputTextModule,
    TableModule,
    InputGroupModule,
    InputGroupAddonModule,
    ToastModule,
    MessageModule,
  ],
  providers: [MessageService],
  templateUrl: './warehouse-page.html',
  styleUrl: './warehouse-page.scss',
})
export class WarehousePage implements OnInit, OnDestroy {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private messageService = inject(MessageService);
  private warehouseApi = inject(WarehouseApiService);
  private cdr = inject(ChangeDetectorRef);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;

  searchQuery = '';
  private searchSubject = new Subject<void>();
  private searchSub?: Subscription;

  warehouses: WarehouseListItem[] = [];
  isLoading = false;
  apiError: string | null = null;

  ngOnInit(): void {
    this.titleService.setTitle(`Warehouses | ${this.brandThemeService.companyName()}`);
    this.loadWarehouses();

    this.searchSub = this.searchSubject.pipe(debounceTime(300)).subscribe(() => {
      this.loadWarehouses();
    });

    const toast = this.route.snapshot.queryParamMap.get('toast');
    if (toast === 'created' || toast === 'updated') {
      setTimeout(() => {
        this.messageService.add({
          severity: 'success',
          summary: toast === 'created' ? 'Warehouse Created' : 'Warehouse Updated',
          detail:
            toast === 'created'
              ? 'The new warehouse has been successfully created.'
              : 'The warehouse has been successfully updated.',
        });
      });
    }
  }

  ngOnDestroy(): void {
    this.searchSub?.unsubscribe();
  }

  loadWarehouses(params?: WarehouseIndexParams): void {
    this.isLoading = true;
    this.apiError = null;
    const requestParams: WarehouseIndexParams = {
      ...params,
      withAddress: true,
      query: this.searchQuery.trim() || undefined,
    };

    this.warehouseApi.getAll(requestParams).subscribe({
      next: (response: WarehouseModel[]) => {
        this.warehouses = response.map((w: WarehouseModel) => ({
          id: w.id,
          name: w.name,
          code: w.id.substring(0, 8).toUpperCase(),
          address: this.formatWarehouseAddress(w),
          status: w.isActive ? 'Operational' : 'Offline',
          releases: w.releases_count || 0,
          isDefault: w.isDefault,
        }));
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: err => {
        console.error('Failed to load warehouses:', err);
        this.apiError = 'Unable to retrieve warehouses. Please try again later.';
        this.messageService.add({
          severity: 'error',
          summary: 'Load Failed',
          detail: 'Unable to retrieve warehouses. Please try again later.',
        });
        this.isLoading = false;
        this.cdr.markForCheck();
      },
    });
  }

  private formatWarehouseAddress(warehouse: WarehouseModel): string {
    const address = warehouse.address;
    if (!address) {
      return 'No Address';
    }

    return [
      address.addressLine,
      address.street,
      address.barangay,
      address.cityMunicipality,
      address.province,
    ]
      .filter((value, index, values) => Boolean(value) && values.indexOf(value) === index)
      .join(', ');
  }

  onSearchInput(): void {
    this.searchSubject.next();
  }

  onSearchClear(): void {
    this.searchQuery = '';
    this.loadWarehouses();
  }

  onAddWarehouse(): void {
    this.router.navigate(['/warehouses/create']);
  }

  onVisit(warehouse: WarehouseListItem): void {
    this.router.navigate(['/warehouses', warehouse.id]);
  }

  onEdit(warehouse: WarehouseListItem): void {
    this.router.navigate(['/warehouses/edit', warehouse.id]);
  }
}
