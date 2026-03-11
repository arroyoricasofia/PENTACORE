import {
  ChangeDetectorRef,
  Component,
  inject,
  input,
  OnInit,
  ViewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { TableModule } from 'primeng/table';
import { InputNumberModule } from 'primeng/inputnumber';
import { Popover, PopoverModule } from 'primeng/popover';
import { AutoCompleteModule, AutoCompleteCompleteEvent } from 'primeng/autocomplete';

interface WarehouseConfig {
  productName: string;
  sku: string;
  currentStock: number;
  status: string;
  availability: string;
  lowStockLevel?: number;
  criticalStockLevel?: number;
}

@Component({
  selector: 'app-warehouse-configuration-page',
  standalone: true,
  imports: [
    FormsModule,
    ButtonModule,
    InputGroupModule,
    InputGroupAddonModule,
    TableModule,
    InputNumberModule,
    PopoverModule,
    AutoCompleteModule,
  ],
  templateUrl: './warehouse-configuration-page.html',
  styleUrl: './warehouse-configuration-page.scss',
})
export class WarehouseConfigurationPage implements OnInit {
  private cdr = inject(ChangeDetectorRef);

  // Passed via URL (set by InventoryContainer)
  warehouse_id = input<string | null>(null);

  // ── Data ──────────────────────────────────────────────────────────────
  config: WarehouseConfig[] = [];
  filteredConfig: WarehouseConfig[] = [];

  // ── Search ─────────────────────────────────────────────────────────────
  warehouseSearchQuery = '';
  warehouseSearchSuggestions: string[] = [];

  // ── Edit state ─────────────────────────────────────────────────────────
  editingConfigId: string | null = null;
  @ViewChild('configOp') configOp!: Popover;
  activeConfig: WarehouseConfig | null = null;

  ngOnInit(): void {
    // TODO: replace with real API call once WarehouseConfigurationApiService is available.
    this.config = [
      {
        productName: 'Oak Marine Plywood',
        sku: 'MP01-4X8-OAK-6MM',
        currentStock: 350,
        status: 'In Stock',
        availability: 'Available',
        lowStockLevel: 50,
        criticalStockLevel: 20,
      },
    ];
    this.filteredConfig = [...this.config];
  }

  onWarehouseSearch(event: AutoCompleteCompleteEvent): void {
    const query = event.query.toLowerCase();
    this.warehouseSearchSuggestions = [
      ...new Set(
        this.config
          .filter(
            (c) =>
              c.productName.toLowerCase().includes(query) || c.sku.toLowerCase().includes(query),
          )
          .map((c) => c.productName),
      ),
    ];
    this.applyWarehouseSearch();
  }

  applyWarehouseSearch(): void {
    const q = this.warehouseSearchQuery.toLowerCase();
    this.filteredConfig = q
      ? this.config.filter(
          (c) => c.productName.toLowerCase().includes(q) || c.sku.toLowerCase().includes(q),
        )
      : [...this.config];
  }

  onWarehouseSearchClear(): void {
    this.warehouseSearchQuery = '';
    this.applyWarehouseSearch();
  }

  openConfigMenu(event: Event, config: WarehouseConfig) {
    this.activeConfig = config;
    this.configOp.show(event);
  }

  enableEdit(sku: string) {
    if (!sku) return;
    this.editingConfigId = sku;
    this.cdr.detectChanges();
  }

  saveEdit() {
    this.editingConfigId = null;
    this.cdr.detectChanges();
  }

  cancelEdit() {
    this.editingConfigId = null;
    this.cdr.detectChanges();
  }

  setUnavailable(sku: string) {
    if (!sku) return;
    const config = this.config.find((c) => c.sku === sku);
    if (config) config.availability = 'Unavailable';
  }
}
