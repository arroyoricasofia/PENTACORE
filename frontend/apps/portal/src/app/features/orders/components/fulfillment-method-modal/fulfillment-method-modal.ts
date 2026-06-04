import {
  Component,
  EventEmitter,
  Input,
  Output,
  inject,
  OnChanges,
  SimpleChanges,
  computed,
  signal,
  ChangeDetectorRef,
  ViewEncapsulation,
  input,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { RadioButtonModule } from 'primeng/radiobutton';
import { InputTextModule } from 'primeng/inputtext';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { SelectButtonModule } from 'primeng/selectbutton';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { TagModule } from 'primeng/tag';
import {
  OrdersFulfillmentApiService,
  WarehouseWithStock,
  PortalAddress,
} from '../../services/orders-fulfillment-api';
import { WarehouseStock, WarehouseItemStatus } from '@pentacore/models';
import { DividerModule } from 'primeng/divider';
import { ScrollPanelModule } from 'primeng/scrollpanel';
import { MessageModule } from 'primeng/message';
import { SkeletonModule } from 'primeng/skeleton';
import { TooltipModule } from 'primeng/tooltip';

export type FulfillmentMethod = 'pickup' | 'delivery';

export interface FulfillmentSelection {
  method: FulfillmentMethod;
  id: string; // Warehouse ID or Address ID
  label: string; // Warehouse Name or Address string
  extra?: unknown;
}

@Component({
  selector: 'app-fulfillment-method-modal',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    ButtonModule,
    RadioButtonModule,
    InputTextModule,
    IconFieldModule,
    InputIconModule,
    SelectButtonModule,
    TagModule,
    DividerModule,
    ScrollPanelModule,
    MessageModule,
    SkeletonModule,
    TooltipModule,
  ],
  templateUrl: './fulfillment-method-modal.html',
  styleUrl: './fulfillment-method-modal.scss',
  encapsulation: ViewEncapsulation.None,
})
export class FulfillmentMethodModal implements OnChanges {
  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Input() items: {
    variationId: number;
    qty: number | null;
    description?: string;
    supply?: string;
  }[] = [];
  customAddress = input<{ addressLine: string; cityMunicipality: string; province: string } | null>(
    null
  );
  @Input() customerId?: string | null;
  @Input() defaultWarehouseId: string | null = null;
  @Output() selectionApplied = new EventEmitter<FulfillmentSelection>();

  private warehouseApi = inject(WarehouseApiService);
  private fulfillmentApi = inject(OrdersFulfillmentApiService);
  private cdr = inject(ChangeDetectorRef);

  selectedMethod = signal<FulfillmentMethod>('pickup');
  selectedId = signal<string | null>(null);
  searchQuery = signal<string>('');
  loading = signal(false);
  errorMessage = signal<string | null>(null);

  fulfillmentOptions = [
    { label: 'Warehouse Pickup', value: 'pickup', icon: 'pi pi-building' },
    { label: 'Company Delivery', value: 'delivery', icon: 'pi pi-truck' },
  ];

  warehouses = signal<WarehouseWithStock[]>([]);

  addresses = signal<PortalAddress[]>([]);

  displayAddresses = computed(() => {
    const list: (PortalAddress & { isTemporary?: boolean })[] = [...this.addresses()];
    const formVal = this.customAddress();
    if (formVal) {
      const { addressLine, cityMunicipality, province } = formVal;
      if (addressLine || cityMunicipality || province) {
        list.unshift({
          id: -1 as unknown as PortalAddress['id'],
          addressLine: addressLine || '',
          cityMunicipality: cityMunicipality || '',
          province: province || '',
          isTemporary: true,
        } as unknown as PortalAddress & { isTemporary?: boolean });
      }
    }
    return list;
  });

  filteredWarehouses = computed(() => {
    const query = this.searchQuery().toLowerCase();
    const list = this.warehouses();
    if (!query) return list;
    return list.filter(
      w =>
        w.name.toLowerCase().includes(query) ||
        w.address?.cityMunicipality?.toLowerCase().includes(query)
    );
  });

  ngOnChanges(changes: SimpleChanges): void {
    // Reload all data every time the modal opens.
    // ngOnChanges fires after Angular has set all @Input() values,
    // so this.items is guaranteed to reflect the current quotation lines.
    if (changes['visible']?.currentValue === true) {
      this.loadWarehouses();
      this.loadAddresses();
      this.applyDefaults();
    }
  }

  loadWarehouses() {
    this.loading.set(true);
    this.errorMessage.set(null);

    const variationIds = (this.items || []).map(item => item.variationId);

    this.fulfillmentApi.getWarehousesWithStock(variationIds).subscribe({
      next: res => {
        this.warehouses.set(res);
        this.loading.set(false);
        this.cdr.detectChanges();
      },
      error: err => {
        console.error('[FulfillmentMethodModal] Failed to load warehouses:', err);
        this.errorMessage.set(err.error?.message || err.message || 'Failed to load warehouses');
        this.loading.set(false);
      },
    });
  }

  loadAddresses() {
    this.loading.set(true);
    this.errorMessage.set(null);

    if (!this.customerId) {
      this.addresses.set([]);
      this.loading.set(false);
      this.cdr.detectChanges();
      return;
    }

    this.fulfillmentApi.getDeliveryAddresses(this.customerId).subscribe({
      next: res => {
        this.addresses.set(res);
        this.loading.set(false);
        this.cdr.detectChanges();
      },
      error: err => {
        console.error('[FulfillmentMethodModal] Failed to load addresses:', err);
        if (err.status === 404) {
          this.addresses.set([]);
          this.errorMessage.set(null);
        } else {
          this.errorMessage.set(
            err.error?.message || err.message || 'Failed to load shipping addresses'
          );
        }
        this.loading.set(false);
        this.cdr.detectChanges();
      },
    });
  }

  setMethod(method: FulfillmentMethod) {
    this.selectedMethod.set(method);
    this.selectedId.set(null); // Reset selection when switching tabs
  }

  onSearch(event: Event) {
    const target = event.target as HTMLInputElement;
    this.searchQuery.set(target.value);
  }

  apply() {
    const method = this.selectedMethod();
    const id = this.selectedId();

    if (!id) return;

    let label = '';
    if (method === 'pickup') {
      const warehouse = this.warehouses().find(w => w.id === id);
      if (warehouse && !warehouse.isActive) return; // Prevent selection of inactive warehouses
      label = warehouse?.name || '';
    } else {
      const addr = this.displayAddresses().find(a => a.id.toString() === id);
      label = addr
        ? `${addr.addressLine}, ${addr.cityMunicipality}, ${addr.province}`.replace(
            /(^[,\s]+)|([,\s]+$)/g,
            ''
          )
        : '';
    }

    this.selectionApplied.emit({
      method,
      id,
      label,
    });
    this.close();
  }

  close() {
    this.selectedId.set(null); // Reset so next open always re-defaults to the form's state
    this.visibleChange.emit(false);
  }

  private applyDefaults(): void {
    if (this.defaultWarehouseId) {
      this.selectedMethod.set('pickup');
      this.selectedId.set(this.defaultWarehouseId);
    } else if (this.customAddress()) {
      this.selectedMethod.set('delivery');
      this.selectedId.set('-1'); // sentinel ID for the temporary address entry
    } else {
      // No default available — clear any prior selection
      this.selectedId.set(null);
    }
  }

  // Real stock status derivation
  getStockStatus(warehouse: WarehouseWithStock) {
    if (this.items.length === 0) {
      return {
        label: 'Items Not Selected',
        severity: 'secondary' as const,
        color: '#64748b',
        bg: '#f1f5f9',
      };
    }

    if (!warehouse.isActive) {
      return {
        label: 'Closed / Inactive',
        severity: 'danger' as const,
        color: '#ef4444',
        bg: '#fef2f2',
      };
    }

    let fullyStocked = true;
    let hasAnyAvailable = false;
    let hasNotCarried = false;
    let hasOutOfStock = false;

    (this.items || []).forEach(item => {
      const stock = warehouse.stockItems.find(
        s => Number(s.variationId) === Number(item.variationId)
      );
      const requested = item.qty || 0;

      // No stock record at all → item was never assigned to this warehouse
      if (!stock || !stock.isActive) {
        fullyStocked = false;
        hasNotCarried = true;
        return;
      }

      const available = this.getAvailableStock(stock, item);
      if (available >= requested) {
        hasAnyAvailable = true;
      } else {
        fullyStocked = false;
        if (available > 0) hasAnyAvailable = true;
        hasOutOfStock = true;
      }
    });

    if (fullyStocked) {
      return {
        label: 'Ready for Pickup',
        severity: 'success' as const,
        color: '#22c55e',
        bg: '#f0fdf4',
      };
    } else if (!hasAnyAvailable && !hasNotCarried && hasOutOfStock) {
      return {
        label: 'Backorder Required',
        severity: 'warn' as const,
        color: '#eab308',
        bg: '#fefce8',
      };
    } else if (hasNotCarried && !hasOutOfStock && !hasAnyAvailable) {
      return {
        label: 'Unavailable',
        severity: 'danger' as const,
        color: '#ef4444',
        bg: '#fef2f2',
      };
    } else if (hasNotCarried) {
      return {
        label: 'Items Not Available Here',
        severity: 'restricted' as const,
        color: '#c2410c',
        bg: '#fff7ed',
      };
    } else {
      return {
        label: 'Partial Stock',
        severity: 'warn' as const,
        color: '#eab308',
        bg: '#fefce8',
      };
    }
  }

  getStockItems(warehouse: WarehouseWithStock) {
    return (this.items || []).map(item => {
      const stock = warehouse.stockItems.find(
        s => Number(s.variationId) === Number(item.variationId)
      );
      const requestedQty = item.qty || 0;

      // No stock record or deactivated → not carried at this warehouse at all
      if (!stock || !stock.isActive) {
        return {
          name: item.description || `Item ${item.variationId}`,
          qty: 0,
          requestedQty,
          itemStatus: WarehouseItemStatus.NOT_CARRIED,
        };
      }

      const available = this.getAvailableStock(stock, item);
      const itemStatus =
        available >= requestedQty
          ? WarehouseItemStatus.AVAILABLE
          : WarehouseItemStatus.OUT_OF_STOCK;

      return {
        name: item.description || `Item ${item.variationId}`,
        qty: available,
        requestedQty,
        itemStatus,
      };
    });
  }

  private getAvailableStock(
    stock: WarehouseStock | undefined,
    item: { variationId: number; qty: number | null; supply?: string }
  ): number {
    if (!stock) return 0;

    if (item.supply === 'damaged') {
      return stock.damaged || 0;
    } else if (item.supply === 'semi damaged' || item.supply === 'semiDamaged') {
      return stock.semiDamaged || 0;
    }

    // good - reserved for accurate available quantity (consistent with backend)
    return Math.max(0, (stock.good || 0) - (stock.reserved || 0));
  }
}
