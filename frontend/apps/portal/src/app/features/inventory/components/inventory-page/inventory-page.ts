import { ChangeDetectorRef, Component, inject, OnInit, ViewChild } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { FormsModule } from '@angular/forms';
import { SelectButtonModule } from 'primeng/selectbutton';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { Popover, PopoverModule } from 'primeng/popover';
import { Router } from '@angular/router';
import { Tabs } from 'primeng/tabs';
import { TabList } from 'primeng/tabs';
import { Tab } from 'primeng/tabs';
import { TabPanels } from 'primeng/tabs';
import { TabPanel } from 'primeng/tabs';
import { InventoryFilterModal } from '../inventory-filter-modal/inventory-filter-modal';
import { DatePickerModule } from 'primeng/datepicker';
import { DatePipe, NgClass } from '@angular/common';
import { CheckboxModule } from 'primeng/checkbox';
import { InputNumberModule } from 'primeng/inputnumber';
import { TreeSelectModule } from 'primeng/treeselect';
import { AutoCompleteModule, AutoCompleteCompleteEvent } from 'primeng/autocomplete';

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

interface WarehouseConfig {
  productName: string;
  sku: string;
  currentStock: number;
  status: string;
  availability: string;
  lowStockLevel?: number;
  criticalStockLevel?: number;
}
interface Warehouse {
  name: string;
}

interface InventoryItem {
  id: string;
  productName: string;
  variation: string;
  category: string;
  sku: string;
  quantity: number;
  status: string;
  warehouseQuantities?: WarehouseQuantity[];
  damagedQuantities?: DamagedQuantity[];
}

interface WarehouseQuantity {
  warehouse: string;
  quantity: number;
}

interface DamagedQuantity {
  type: string;
  quantity: number;
}

interface StockBreakdown {
  good: number;
  damaged: number;
  semiDamaged: number;
}

interface StockCount {
  sku: string;
  openingStock: number;
  openingCount: number;
  openingBreakdown: StockBreakdown;
  closingStock: number;
  closingCount: number;
  closingBreakdown: StockBreakdown;
  state?: 'accepted' | null;
  openingLocked?: boolean; // ADD THIS
  closingLocked?: boolean;
}

interface FilterCategory {
  key?: string;
  label?: string;
}
@Component({
  selector: 'app-inventory-page',
  standalone: true,
  imports: [
    InputGroupModule,
    InputGroupAddonModule,
    ButtonModule,
    InputTextModule,
    SelectModule,
    FormsModule,
    SelectButtonModule,
    TableModule,
    TagModule,
    PopoverModule,
    InventoryFilterModal,
    Tabs,
    TabList,
    Tab,
    TabPanels,
    TabPanel,
    DatePickerModule,
    DatePipe,
    CheckboxModule,
    InputNumberModule,
    PopoverModule,
    TreeSelectModule,
    NgClass,
    AutoCompleteModule,
  ],
  templateUrl: './inventory-page.html',
  styleUrls: ['./inventory-page.scss'],
})
export class InventoryPage implements OnInit {
  warehouse!: Warehouse[];
  selectedWarehouse: Warehouse | undefined;
  products: InventoryItem[] = [];
  filteredProducts: InventoryItem[] = [];
  warehouseQuantities?: WarehouseQuantity[];
  inventoryMovements: InventoryMovement[] = [];
  config: WarehouseConfig[] = [];
  stockCount: StockCount[] = [];
  @ViewChild('configOp') configOp!: Popover;

  inventorySearchQuery = '';
  inventorySearchSuggestions: string[] = [];

  movementsSearchQuery = '';
  movementsSearchSuggestions: string[] = [];

  warehouseSearchQuery = '';
  warehouseSearchSuggestions: string[] = [];

  stockSearchQuery = '';
  stockSearchSuggestions: string[] = [];

  activeConfig: WarehouseConfig | null = null;

  activeFilterCategories: string[] = [];
  activeFilterStatuses: string[] = [];

  movementStartDate: Date | null = null;
  movementEndDate: Date | null = null;
  useCurrentDateAsEnd = false;

  private router = inject(Router);

  ngOnInit() {
    this.warehouse = [{ name: 'Warehouse A' }, { name: 'Warehouse B' }, { name: 'Warehouse C' }];

    this.products = [
      {
        id: '1',
        productName: 'Oak Marine Plywood',
        variation: 'Oak  -  4 x 8 ft  -  1/4 18 mm  -  1/4 18 mm',
        category: 'MELAMINE MARINE LAMINATED - WOODGRAIN',
        sku: 'MP01-4X8-OAK-6MM',
        quantity: 400,
        status: 'In Stock',
        warehouseQuantities: [
          { warehouse: 'Warehouse A', quantity: 350 },
          { warehouse: 'China', quantity: 50 },
        ],
        damagedQuantities: [
          { type: 'Semi Damaged', quantity: 12 },
          { type: 'Damaged', quantity: 6 },
        ],
      },
      {
        id: '2',
        productName: 'Oak Marine Plywood',
        variation: 'Oak  -  4 x 8 ft  -  1/4 18 mm  -  1/4 18 mm',
        category: 'MELAMINE MARINE LAMINATED - WOODGRAIN',
        sku: 'MP01-4X8-OAK-6MM',
        quantity: 0,
        status: 'Out of Stock',
      },
      {
        id: '3',
        productName: 'Oak Marine Plywood',
        variation: 'Oak  -  4 x 8 ft  -  1/4 18 mm  -  1/4 18 mm',
        category: 'MELAMINE MARINE LAMINATED - WOODGRAIN',
        sku: 'MP01-4X8-OAK-6MM',
        quantity: 200,
        status: 'Low Stock',
        warehouseQuantities: [
          { warehouse: 'Warehouse A', quantity: 150 },
          { warehouse: 'China', quantity: 50 },
        ],
        damagedQuantities: [
          { type: 'Semi Damaged', quantity: 12 },
          { type: 'Damaged', quantity: 6 },
        ],
      },
      {
        id: '4',
        productName: 'Oak Marine Plywood',
        variation: 'Oak  -  4 x 8 ft  -  1/4 18 mm  -  1/4 18 mm',
        category: 'MELAMINE MARINE LAMINATED - WOODGRAIN',
        sku: 'MP01-4X8-OAK-6MM',
        quantity: 0,
        status: 'Unavailable',
      },
    ];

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

    this.stockCount = [
      {
        sku: 'MP01-4X8-OAK-6MM',
        openingStock: 450,
        openingCount: 200,
        openingBreakdown: { good: 198, damaged: 1, semiDamaged: 1 },
        closingStock: 400,
        closingCount: 250,
        closingBreakdown: { good: 250, damaged: 0, semiDamaged: 0 },
      },
      {
        sku: 'MP01-4X8-OAK-6MM',
        openingStock: 450,
        openingCount: 200,
        openingBreakdown: { good: 195, damaged: 3, semiDamaged: 2 },
        closingStock: 400,
        closingCount: 200,
        closingBreakdown: { good: 195, damaged: 3, semiDamaged: 2 },
      },
    ];

    this.filteredProducts = [...this.products];
    this.updateStatusCounts();
    this.filteredMovements = [...this.inventoryMovements];
    this.filteredConfig = [...this.config];
    this.filteredStockCount = [...this.stockCount];
  }

  statusOptions = [
    { label: 'All Products', value: 'all' },
    { label: '21 In Stock', value: 'in-stock', color: '#22c55e' },
    { label: '7 Low Stock', value: 'low-stock', color: '#eab308' },
    { label: '3 Out of Stock', value: 'out-of-stock', color: '#ef4444' },
    { label: 'Unavailable', value: 'unavailable', color: '#9ca3af' },
  ];

  stockStatusOptions = [
    { name: 'In Stock' },
    { name: 'Low Stock' },
    { name: 'Out of Stock' },
    { name: 'Unavailable' },
  ];

  selectedStatus = 'all';

  updateStatusCounts() {
    const inStockCount = this.products.filter((p) => p.status === 'In Stock').length;
    const lowStockCount = this.products.filter((p) => p.status === 'Low Stock').length;
    const outOfStockCount = this.products.filter((p) => p.status === 'Out of Stock').length;
    const unavailableCount = this.products.filter((p) => p.status === 'Unavailable').length;

    this.statusOptions = [
      { label: 'All Products', value: 'all' },
      { label: `${inStockCount} In Stock`, value: 'in-stock', color: '#22c55e' },
      { label: `${lowStockCount} Low Stock`, value: 'low-stock', color: '#eab308' },
      { label: `${outOfStockCount} Out of Stock`, value: 'out-of-stock', color: '#ef4444' },
      { label: `${unavailableCount} Unavailable`, value: 'unavailable', color: '#9ca3af' },
    ];
  }

  getStatusSeverity(
    status: string,
  ): 'success' | 'danger' | 'warn' | 'secondary' | 'info' | 'contrast' {
    switch (status) {
      case 'In Stock':
        return 'success';
      case 'Out of Stock':
        return 'danger';
      case 'Low Stock':
        return 'warn';
      case 'Unavailable':
        return 'secondary';
      default:
        return 'info';
    }
  }

  getStatusStyle(status: string): Record<string, string> {
    const baseStyle = {
      fontSize: '0.75rem',
      padding: '0.35rem 0.75rem',
      borderRadius: '1rem',
      fontWeight: '500',
    };

    switch (status) {
      case 'In Stock':
        return {
          ...baseStyle,
          backgroundColor: '#cbffde',
          color: '#15845d',
          border: 'none',
        };
      case 'Out of Stock':
        return {
          ...baseStyle,
          backgroundColor: '#ffc4c4',
          color: '#b91c1c',
          border: 'none',
        };
      case 'Low Stock':
        return {
          ...baseStyle,
          backgroundColor: '#fffc9e',
          color: '#a16207',
          border: 'none',
        };
      case 'Unavailable':
        return {
          ...baseStyle,
          backgroundColor: '#d8d9dc',
          color: '#374151',
          border: 'none',
        };
      default:
        return baseStyle;
    }
  }

  onStatusChange(event: { value?: string }) {
    if (event.value) {
      this.filterProducts(event.value);
    }
  }

  onFilterApplied(filter: {
    categories: FilterCategory[];
    statuses: { key: string; name: string }[];
  }) {
    this.activeFilterCategories = filter.categories
      .map((c) => c.label ?? c.key)
      .filter((v): v is string => !!v);
    this.activeFilterStatuses = filter.statuses.map((s) => s.name);
    this.applyInventorySearch(); // re-run with new filters combined
  }

  filterProducts(status: string) {
    if (status === 'all') {
      this.filteredProducts = [...this.products];
    } else {
      const statusMap: Record<string, string> = {
        'in-stock': 'In Stock',
        'low-stock': 'Low Stock',
        'out-of-stock': 'Out of Stock',
        unavailable: 'Unavailable',
      };

      const mappedStatus = statusMap[status];
      this.filteredProducts = this.products.filter((product) => product.status === mappedStatus);
    }
  }

  categoryOptions = [
    {
      key: '0',
      label: 'Category 1',
      children: [
        {
          key: '0-0',
          label: 'Subcategory 1-1',
        },
        {
          key: '0-1',
          label: 'Subcategory 1-2',
        },
      ],
    },
    {
      key: '1',
      label: 'Category 2',
      children: [
        {
          key: '1-0',
          label: 'Subcategory 2-1',
        },
        {
          key: '1-1',
          label: 'Subcategory 2-2',
        },
      ],
    },
  ];

  onInventorySearch(event: AutoCompleteCompleteEvent): void {
    const query = event.query.toLowerCase();
    this.inventorySearchSuggestions = [
      ...new Set(
        this.products
          .filter(
            (p) =>
              p.productName.toLowerCase().includes(query) || p.sku.toLowerCase().includes(query),
          )
          .flatMap((p) => [p.productName, p.sku]), // 👈 suggest both name and sku
      ),
    ];
    this.applyInventorySearch();
  }

  applyInventorySearch(): void {
    const q = this.inventorySearchQuery.toLowerCase();

    let results =
      this.selectedStatus === 'all'
        ? this.products
        : this.products.filter(
            (p) =>
              p.status ===
              ({
                'in-stock': 'In Stock',
                'low-stock': 'Low Stock',
                'out-of-stock': 'Out of Stock',
                unavailable: 'Unavailable',
              }[this.selectedStatus] ?? ''),
          );

    // Warehouse filter
    if (this.selectedWarehouse) {
      results = results.filter((p) =>
        p.warehouseQuantities?.some((wq) => wq.warehouse === this.selectedWarehouse!.name),
      );
    }

    if (this.activeFilterStatuses.length > 0) {
      results = results.filter((p) => this.activeFilterStatuses.includes(p.status));
    }

    if (this.activeFilterCategories.length > 0) {
      results = results.filter((p) => this.activeFilterCategories.includes(p.category));
    }

    this.filteredProducts = q
      ? results.filter(
          (p) => p.productName.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q),
        )
      : results;
  }

  onInventorySearchClear(): void {
    this.inventorySearchQuery = '';
    this.applyInventorySearch();
  }

  // --- Movements Tab ---
  filteredMovements: InventoryMovement[] = [];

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
      const afterStart = start ? date >= start : true;
      const beforeEnd = end ? date <= end : true;
      return afterStart && beforeEnd;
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

  // --- Warehouse Config Tab ---
  filteredConfig: WarehouseConfig[] = [];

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

  // --- Stock Count Tab ---
  filteredStockCount: StockCount[] = [];

  onStockSearch(event: AutoCompleteCompleteEvent): void {
    const query = event.query.toLowerCase();
    this.stockSearchSuggestions = [
      ...new Set(
        this.stockCount.filter((s) => s.sku.toLowerCase().includes(query)).map((s) => s.sku),
      ),
    ];
    this.applyStockSearch();
  }

  applyStockSearch(): void {
    const q = this.stockSearchQuery.toLowerCase();
    this.filteredStockCount = q
      ? this.stockCount.filter((s) => s.sku.toLowerCase().includes(q))
      : [...this.stockCount];
  }

  onStockSearchClear(): void {
    this.stockSearchQuery = '';
    this.applyStockSearch();
  }

  private cdr = inject(ChangeDetectorRef);

  showFilterModal = false;

  editingConfigId: string | null = null;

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
    // Save logic here
    this.editingConfigId = null;
    this.cdr.detectChanges();
  }

  cancelEdit() {
    // Optionally restore original values
    this.editingConfigId = null;
    this.cdr.detectChanges();
  }

  setUnavailable(sku: string) {
    // Your logic to set product as unavailable
    if (!sku) return;
    const config = this.config.find((c) => c.sku === sku);
    if (config) {
      config.availability = 'Unavailable';
    }
  }

  formatDiff(diff: number): string {
    if (diff > 0) return `+${diff}`;
    return `${diff}`;
  }

  getDiffClass(diff: number): string {
    if (diff < 0) return 'diff-negative';
    if (diff > 0) return 'diff-positive';
    return 'diff-zero';
  }

  syncOpeningCount(count: StockCount): void {
    count.openingCount =
      (count.openingBreakdown.good ?? 0) +
      (count.openingBreakdown.damaged ?? 0) +
      (count.openingBreakdown.semiDamaged ?? 0);
  }

  syncClosingCount(count: StockCount): void {
    count.closingCount =
      (count.closingBreakdown.good ?? 0) +
      (count.closingBreakdown.damaged ?? 0) +
      (count.closingBreakdown.semiDamaged ?? 0);
  }

  onOpeningCountChange(count: StockCount): void {
    // Redistribute: keep damaged/semiDamaged, put remainder in good
    const remainder =
      count.openingCount -
      (count.openingBreakdown.damaged ?? 0) -
      (count.openingBreakdown.semiDamaged ?? 0);
    count.openingBreakdown.good = Math.max(0, remainder);
  }

  onClosingCountChange(count: StockCount): void {
    const remainder =
      count.closingCount -
      (count.closingBreakdown.damaged ?? 0) -
      (count.closingBreakdown.semiDamaged ?? 0);
    count.closingBreakdown.good = Math.max(0, remainder);
  }

  onAccept(count: StockCount): void {
    count.openingLocked = true;
    count.closingLocked = true;
    this.cdr.detectChanges();
  }

  onReject(count: StockCount): void {
    count.openingCount = 0;
    count.openingBreakdown = { good: 0, damaged: 0, semiDamaged: 0 };
    count.closingCount = 0;
    count.closingBreakdown = { good: 0, damaged: 0, semiDamaged: 0 };
  }

  unlockOpening(count: StockCount): void {
    count.openingLocked = false;
    count.closingLocked = true;
    // If both are unlocked, clear the accepted state
    this.cdr.detectChanges();
  }

  unlockClosing(count: StockCount): void {
    count.closingLocked = false;
    count.openingLocked = true;
    this.cdr.detectChanges();
  }

  unlockBoth(count: StockCount): void {
    count.openingLocked = false;
    count.closingLocked = false;
    this.cdr.detectChanges();
  }

  @ViewChild('countOp') countOp!: Popover;
  activeCount: StockCount | null = null;

  openCountMenu(event: Event, count: StockCount) {
    this.activeCount = count;
    this.countOp.show(event);
  }

  undoCount(count: StockCount) {
    count.state = null;
  }

  validateAllCounts(): void {
    this.stockCount.forEach((count) => {
      count.openingLocked = true;
      count.closingLocked = true;
    });
    this.cdr.detectChanges();
  }
}
