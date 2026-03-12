import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { inject } from '@angular/core';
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

export interface Warehouse {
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
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private messageService = inject(MessageService);

  showFilterModal = false;

  searchQuery = '';

  warehouses: Warehouse[] = [
    {
      id: '1',
      name: 'Warehouse A',
      code: 'WH-01 Mandaluyong',
      address: '123 Street name, City, Philippines',
      status: 'Operational',
      releases: 245,
    },
    {
      id: '2',
      name: 'Warehouse B',
      code: 'WH-02 Bulacan',
      address: '123 Street name, City, Philippines',
      status: 'Operational',
      releases: 312,
    },
    {
      id: '3',
      name: 'Warehouse C',
      code: 'WH-03 Manila',
      address: '123 Street name, City, Philippines',
      status: 'Offline',
      releases: 0,
    },
  ];

  filteredWarehouses: Warehouse[] = [];

  ngOnInit(): void {
    this.applyFilters();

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

  searchSuggestions: string[] = [];

  onSearch(event: { query: string }): void {
    const q = event.query.toLowerCase().trim();

    // Build suggestions from name, code, and address fields
    const matches = new Set<string>();
    this.warehouses.forEach(w => {
      if (w.name.toLowerCase().includes(q)) matches.add(w.name);
      if (w.code.toLowerCase().includes(q)) matches.add(w.code);
      if (w.address.toLowerCase().includes(q)) matches.add(w.address);
    });

    this.searchSuggestions = Array.from(matches);
  }

  onSearchClear(): void {
    this.searchQuery = '';
    this.applyFilters();
  }

  applyFilters(): void {
    const q = (typeof this.searchQuery === 'string' ? this.searchQuery : '').toLowerCase().trim();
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

  onFilter(): void {
    this.showFilterModal = true;
  }

  onFiltersApplied(filters: WarehouseFilters): void {
    // TODO: apply filter logic to filteredWarehouses
    console.log('Filters applied:', filters);
  }

  onFiltersReset(): void {
    this.applyFilters();
  }

  onAddWarehouse(): void {
    this.router.navigate(['/warehouses/create']);
  }

  onVisit(warehouse: Warehouse): void {
    this.router.navigate(['/warehouses', warehouse.id]);
  }

  onEdit(warehouse: Warehouse): void {
    this.router.navigate(['/warehouses/create'], {
      queryParams: { id: warehouse.id },
    });
  }
}
