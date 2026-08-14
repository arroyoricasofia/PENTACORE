import { Title } from '@angular/platform-browser';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { ToastModule } from 'primeng/toast';
import { MessageModule } from 'primeng/message';
import { MessageService } from 'primeng/api';
import { WarehouseApiService } from '../../services/warehouse-api';
import { WarehouseIndexParams } from '@pentacore/validators';
import { Warehouse as WarehouseModel, PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

export interface WarehouseListItem {
  id: string;
  name: string;
  code: string;
  address: string;
  status: 'Operational' | 'Offline';
  releases: number;
}
@Component({
  selector: 'app-warehouse-page',
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    InputTextModule,
    TableModule,
    InputGroupModule,
    InputGroupAddonModule,
    AutoCompleteModule,
    ToastModule,
    MessageModule,
  ],
  providers: [MessageService],
  templateUrl: './warehouse-page.html',
  styleUrl: './warehouse-page.scss',
})
export class WarehousePage implements OnInit {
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

  warehouses: WarehouseListItem[] = [];
  filteredWarehouses: WarehouseListItem[] = [];
  apiError: string | null = null;

  ngOnInit(): void {
    this.titleService.setTitle(`Warehouses | ${this.brandThemeService.companyName()}`);
    this.loadWarehouses();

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

  loadWarehouses(params?: WarehouseIndexParams): void {
    this.apiError = null;
    const requestParams: WarehouseIndexParams = {
      ...params,
      withAddress: true,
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
        this.applyFilters();
        this.cdr.detectChanges();
      },
      error: err => {
        console.error('Failed to load warehouses:', err);
        this.apiError = 'Unable to retrieve warehouses. Please try again later.';
        this.messageService.add({
          severity: 'error',
          summary: 'Load Failed',
          detail: 'Unable to retrieve warehouses. Please try again later.',
        });
        this.cdr.detectChanges();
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

  searchSuggestions: string[] = [];

  onSearch(event: { query: string }): void {
    const q = event.query.toLowerCase().trim();

    const matches = new Set<string>();
    this.warehouses.forEach(w => {
      if (w.name.toLowerCase().includes(q)) matches.add(w.name);
      if (w.code.toLowerCase().includes(q)) matches.add(w.code);
      if (w.address.toLowerCase().includes(q)) matches.add(w.address);
    });

    this.searchSuggestions = Array.from(matches);

    if (q.length > 2) {
      this.loadWarehouses({ query: q });
    }
  }

  onSearchClear(): void {
    this.searchQuery = '';
    this.loadWarehouses();
  }

  applyFilters(): void {
    const q = this.searchQuery.toLowerCase().trim();
    if (!q) {
      this.filteredWarehouses = [...this.warehouses];
      return;
    }
    this.filteredWarehouses = this.warehouses.filter(
      w =>
        w.name.toLowerCase().includes(q) ||
        w.code.toLowerCase().includes(q) ||
        w.address.toLowerCase().includes(q)
    );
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
