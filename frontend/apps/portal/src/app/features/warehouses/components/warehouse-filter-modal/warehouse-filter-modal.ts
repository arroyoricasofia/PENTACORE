import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { SelectModule } from 'primeng/select';
import { InputNumberModule } from 'primeng/inputnumber';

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
export class WarehouseFilterModal {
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

  managedByOptions = [
    { label: 'Juan Dela Cruz', value: 'juan-dela-cruz' },
    { label: 'Maria Santos', value: 'maria-santos' },
    { label: 'Pedro Reyes', value: 'pedro-reyes' },
  ];

  locationOptions = [
    { label: 'Mandaluyong', value: 'mandaluyong' },
    { label: 'Bulacan', value: 'bulacan' },
    { label: 'Manila', value: 'manila' },
  ];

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
