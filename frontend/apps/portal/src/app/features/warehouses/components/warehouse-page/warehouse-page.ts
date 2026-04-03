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
import { MessageService } from 'primeng/api';
import {
  WarehouseFilterModal,
  WarehouseFilters,
} from '../warehouse-filter-modal/warehouse-filter-modal';
import { WarehouseApiService } from '../../services/warehouse-api';
import { WarehouseIndexParams } from '@pentacore/validators';
import { Warehouse as WarehouseModel } from '@pentacore/models';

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
    WarehouseFilterModal,
  ],
  providers: [MessageService],
  templateUrl: './warehouse-page.html',
  styleUrl: './warehouse-page.scss',
})
export class WarehousePage implements OnInit {
  private titleService = inject(Title);

  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private messageService = inject(MessageService);
  private warehouseApi = inject(WarehouseApiService);
  private cdr = inject(ChangeDetectorRef);

  showFilterModal = false;

  searchQuery = '';

  warehouses: WarehouseListItem[] = [];

  filteredWarehouses: WarehouseListItem[] = [];

  ngOnInit(): void {
    this.titleService.setTitle('Warehouses | Pentacore');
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
    this.warehouseApi.getAll(params).subscribe((response: WarehouseModel[]) => {
      const data = response;
      
      this.warehouses = data.map((w: WarehouseModel) => ({
        id: w.id,
        name: w.name,
        code: w.id.substring(0, 8).toUpperCase(),
        address: w.address
          ? [w.address.street, w.address.cityMunicipality, w.address.province]
              .filter(Boolean)
              .join(', ')
          : 'No Address',
        status: w.isActive ? 'Operational' : 'Offline',
        releases: w.releases_count || 0,
      }));
      this.applyFilters();
      this.cdr.detectChanges();
    });
  }

  searchSuggestions: string[] = [];

  onSearch(event: { query: string }): void {
    const q = event.query.toLowerCase().trim();

    // Suggest based on loaded warehouses
    const matches = new Set<string>();
    this.warehouses.forEach((w) => {
      if (w.name.toLowerCase().includes(q)) matches.add(w.name);
      if (w.code.toLowerCase().includes(q)) matches.add(w.code);
      if (w.address.toLowerCase().includes(q)) matches.add(w.address);
    });

    this.searchSuggestions = Array.from(matches);
    
    // Also trigger server-side search if needed
    if (q.length > 2) {
        this.loadWarehouses({ query: q });
    }
  }

  onSearchClear(): void {
    this.searchQuery = '';
    this.loadWarehouses();
  }

  applyFilters(): void {
    const q = (typeof this.searchQuery === 'string' ? this.searchQuery : '').toLowerCase().trim();
    if (!q) {
      this.filteredWarehouses = [...this.warehouses];
      return;
    }
    this.filteredWarehouses = this.warehouses.filter(
      (w) =>
        w.name.toLowerCase().includes(q) ||
        w.code.toLowerCase().includes(q) ||
        w.address.toLowerCase().includes(q)
    );
  }

  onFilter(): void {
    this.showFilterModal = true;
  }

  onFiltersApplied(filters: WarehouseFilters): void {
    console.log('Filters applied:', filters);
    
    const params: WarehouseIndexParams = {
        status: filters.warehouseStatus ? [filters.warehouseStatus === 'operational' ? 'active' : 'inactive'] : undefined,
        managedBy: filters.managedBy || undefined,
        location: filters.location || undefined,
        ordersInMin: filters.ordersInMin !== null ? filters.ordersInMin : undefined,
        ordersInMax: filters.ordersInMax !== null ? filters.ordersInMax : undefined,
        ordersOutMin: filters.ordersOutMin !== null ? filters.ordersOutMin : undefined,
        ordersOutMax: filters.ordersOutMax !== null ? filters.ordersOutMax : undefined,
    };

    this.loadWarehouses(params);
  }

  onFiltersReset(): void {
    this.applyFilters();
  }

  onAddWarehouse(): void {
    this.router.navigate(['/warehouses/create']);
  }

  onVisit(warehouse: WarehouseListItem): void {
    this.router.navigate(['/warehouses', warehouse.id]);
  }

  onEdit(warehouse: WarehouseListItem): void {
    this.router.navigate(['/warehouses/create'], {
      queryParams: { id: warehouse.id },
    });
  }
}

