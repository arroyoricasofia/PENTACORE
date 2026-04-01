import { Title } from '@angular/platform-browser';
import { ChangeDetectorRef, Component, EventEmitter, inject, Input, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { SelectModule } from 'primeng/select';
import { InputNumberModule } from 'primeng/inputnumber';
import { AccountsApiService } from '../../../accounts/services/accounts-api';
import { AddressApiService } from '../../../../shared/services/address-api';
import { User } from '@pentacore/models';

export interface WarehouseFilters {
  sortBy: string;
  warehouseStatus: string;
  managedBy: string;
  location: string;
  ordersInMin: number | null;
  ordersInMax: number | null;
  ordersOutMin: number | null;
  ordersOutMax: number | null;
}

@Component({
  selector: 'app-warehouse-filter-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, ButtonModule, DialogModule, SelectModule, InputNumberModule],
  templateUrl: './warehouse-filter-modal.html',
  styleUrl: './warehouse-filter-modal.scss',
})
export class WarehouseFilterModal implements OnInit {
  private titleService = inject(Title);

  private accountsApi = inject(AccountsApiService);
  private addressApi = inject(AddressApiService);
  private cdr = inject(ChangeDetectorRef);

  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() filtersApplied = new EventEmitter<WarehouseFilters>();
  @Output() filtersReset = new EventEmitter<void>();

  filters: WarehouseFilters = this.emptyFilters();

  sortByOptions = [
    { label: 'Name (A-Z)', value: 'name-asc' },
    { label: 'Name (Z-A)', value: 'name-desc' },
    { label: 'Releases (High to Low)', value: 'releases-desc' },
    { label: 'Releases (Low to High)', value: 'releases-asc' },
    { label: 'Date Created (Newest)', value: 'date-desc' },
    { label: 'Date Created (Oldest)', value: 'date-asc' },
  ];

  statusOptions = [
    { label: 'Operational', value: 'operational' },
    { label: 'Offline', value: 'offline' },
  ];

  managedByOptions: { label: string; value: string }[] = [];
  locationOptions: { label: string; value: string }[] = [];

  isLoadingStaff = false;
  isLoadingLocations = false;
  staffError = '';
  locationError = '';

  ngOnInit(): void {
    this.titleService.setTitle('Warehouses | Pentacore');
    this.loadManagedByOptions();
    this.loadLocationOptions();
  }

  private loadManagedByOptions(): void {
    this.isLoadingStaff = true;
    this.staffError = '';

    this.accountsApi.getAll().subscribe({
      next: (response: User[]) => {
        console.log('Raw users response:', response);
        const users = response || [];
        this.managedByOptions = users.map((u: User) => ({
          label: `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() || u.email,
          value: u.id,
        }));
        this.isLoadingStaff = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.staffError = 'Failed to load staff list.';
        this.isLoadingStaff = false;
      },
    });
  }

  private loadLocationOptions(): void {
    this.isLoadingLocations = true;
    this.locationError = '';

    this.addressApi.getProvinces().subscribe({
      next: (provinces) => {
        this.locationOptions = provinces.map((p) => ({
          label: p.name,
          value: p.code,
        }));
        this.isLoadingLocations = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.locationError = 'Failed to load locations.';
        this.isLoadingLocations = false;
      },
    });
  }

  onClose(): void {
    this.visible = false;
    this.visibleChange.emit(false);
  }

  onReset(): void {
    this.filters = this.emptyFilters();
    this.filtersReset.emit();
  }

  onApply(): void {
    this.filtersApplied.emit({ ...this.filters });
    this.onClose();
  }

  private emptyFilters(): WarehouseFilters {
    return {
      sortBy: '',
      warehouseStatus: '',
      managedBy: '',
      location: '',
      ordersInMin: null,
      ordersInMax: null,
      ordersOutMin: null,
      ordersOutMax: null,
    };
  }
}
