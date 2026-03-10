import {
  ChangeDetectorRef,
  Component,
  inject,
  input,
  OnInit,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { TableModule } from 'primeng/table';
import { DatePickerModule } from 'primeng/datepicker';
import { CheckboxModule } from 'primeng/checkbox';
import { AutoCompleteModule, AutoCompleteCompleteEvent } from 'primeng/autocomplete';
import { DatePipe } from '@angular/common';

interface InventoryMovement {
  date: Date;
  productName: string;
  sku: string;
  warehouse: string;
  movementType: string;
  openingStock: number;
  difference: number;
  closingStock: number;
}

@Component({
  selector: 'app-stock-movements-page',
  standalone: true,
  imports: [
    FormsModule,
    ButtonModule,
    InputGroupModule,
    InputGroupAddonModule,
    TableModule,
    DatePickerModule,
    CheckboxModule,
    AutoCompleteModule,
    DatePipe,
  ],
  templateUrl: './stock-movements-page.html',
  styleUrl: './stock-movements-page.scss',
})
export class StockMovementsPage implements OnInit {
  private cdr = inject(ChangeDetectorRef);

  // Passed down via URL (warehouse_id comes from the container)
  warehouse_id = input<string | null>(null);

  // ── Data ──────────────────────────────────────────────────────────────
  inventoryMovements: InventoryMovement[] = [];
  filteredMovements: InventoryMovement[] = [];

  // ── Search ─────────────────────────────────────────────────────────────
  movementsSearchQuery = '';
  movementsSearchSuggestions: string[] = [];

  // ── Date range ─────────────────────────────────────────────────────────
  movementStartDate: Date | null = null;
  movementEndDate: Date | null = null;
  useCurrentDateAsEnd = false;

  ngOnInit(): void {
    // TODO: replace with real API call once StockMovementsApiService is available.
    this.inventoryMovements = [
      {
        date: new Date('2024-06-01'),
        productName: 'Oak Marine Plywood',
        sku: 'MP01-4X8-OAK-6MM',
        warehouse: 'Warehouse A',
        movementType: 'Sale Item',
        openingStock: 400,
        difference: -50,
        closingStock: 350,
      },
    ];
    this.filteredMovements = [...this.inventoryMovements];
  }

  applyMovementsDateFilter(): void {
    const start = this.movementStartDate;
    const end = this.useCurrentDateAsEnd ? new Date() : this.movementEndDate;
    this.filteredMovements = this.inventoryMovements.filter((m) => {
      const date = new Date(m.date);
      const afterStart = start ? date >= start : true;
      const beforeEnd = end ? date <= end : true;
      return afterStart && beforeEnd;
    });
    const q = this.movementsSearchQuery.toLowerCase();
    if (q) {
      this.filteredMovements = this.filteredMovements.filter(
        (m) =>
          m.productName.toLowerCase().includes(q) ||
          m.sku.toLowerCase().includes(q) ||
          m.warehouse.toLowerCase().includes(q),
      );
    }
  }

  onMovementsSearch(event: AutoCompleteCompleteEvent): void {
    const query = event.query.toLowerCase();
    this.movementsSearchSuggestions = [
      ...new Set(
        this.inventoryMovements
          .filter(
            (m) =>
              m.productName.toLowerCase().includes(query) || m.sku.toLowerCase().includes(query),
          )
          .map((m) => m.productName),
      ),
    ];
    this.applyMovementsSearch();
  }

  applyMovementsSearch(): void {
    const q = this.movementsSearchQuery.toLowerCase();
    const start = this.movementStartDate;
    const end = this.useCurrentDateAsEnd ? new Date() : this.movementEndDate;
    const results = this.inventoryMovements.filter((m) => {
      const date = new Date(m.date);
      return (start ? date >= start : true) && (end ? date <= end : true);
    });
    this.filteredMovements = q
      ? results.filter(
          (m) =>
            m.productName.toLowerCase().includes(q) ||
            m.sku.toLowerCase().includes(q) ||
            m.warehouse.toLowerCase().includes(q),
        )
      : results;
  }

  onMovementsSearchClear(): void {
    this.movementsSearchQuery = '';
    this.applyMovementsSearch();
  }
}
