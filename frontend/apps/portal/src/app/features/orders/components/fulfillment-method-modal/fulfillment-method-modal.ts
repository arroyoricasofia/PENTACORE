import {
  Component,
  EventEmitter,
  Input,
  Output,
  inject,
  OnInit,
  computed,
  signal,
  ChangeDetectorRef,
  ViewEncapsulation,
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
import { OrdersFulfillmentApiService, WarehouseWithStock, PortalAddress } from '../../services/orders-fulfillment-api';
import { DividerModule } from 'primeng/divider';
import { ScrollPanelModule } from 'primeng/scrollpanel';
import { MessageModule } from 'primeng/message';
import { SkeletonModule } from 'primeng/skeleton';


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
  ],
  templateUrl: './fulfillment-method-modal.html',
  styleUrl: './fulfillment-method-modal.scss',
  encapsulation: ViewEncapsulation.None,
})
export class FulfillmentMethodModal implements OnInit {
  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Input() items: { variationId: number; qty: number | null; description?: string }[] = [];
  @Input() customAddress: { addressLine: string; cityMunicipality: string; province: string } | null = null;
  @Input() customerId?: string | null;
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
    { label: 'Company Delivery', value: 'delivery', icon: 'pi pi-truck' }
  ];

  warehouses = signal<WarehouseWithStock[]>([]);
  
  addresses = signal<PortalAddress[]>([]);

  displayAddresses = computed(() => {
    const list = [...this.addresses()];
    if (this.customAddress) {
      const { addressLine, cityMunicipality, province } = this.customAddress;
      if (addressLine || cityMunicipality || province) {
        list.unshift({
          id: -1,
          addressLine: addressLine || '',
          cityMunicipality: cityMunicipality || '',
          province: province || '',
        } as unknown as PortalAddress);
      }
    }
    return list;
  });

  filteredWarehouses = computed(() => {
    const query = this.searchQuery().toLowerCase();
    const list = this.warehouses();
    if (!query) return list;
    return list.filter(w => 
      w.name.toLowerCase().includes(query) || 
      w.address?.cityMunicipality?.toLowerCase().includes(query)
    );
  });

  ngOnInit(): void {
    this.loadData();
  }

  loadData() {
    this.loadWarehouses();
    this.loadAddresses();
  }

  loadWarehouses() {
    this.loading.set(true);
    this.errorMessage.set(null);

    const variationIds = this.items.map(item => item.variationId);
    if (variationIds.length === 0) {
      this.warehouseApi.getAll().subscribe({
        next: (res) => {
          this.warehouses.set(res.map(w => ({ 
            ...w, 
            address: w.address as PortalAddress | null,
            stockItems: [] 
          } as WarehouseWithStock)));
          this.loading.set(false);
          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error('[FulfillmentMethodModal] Failed to load warehouses:', err);
          this.errorMessage.set(err.error?.message || err.message || 'Failed to load warehouses');
          this.loading.set(false);
        }
      });
      return;
    }

    this.fulfillmentApi.getWarehousesWithStock(variationIds).subscribe({
      next: (res) => {
        this.warehouses.set(res);
        this.loading.set(false);
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('[FulfillmentMethodModal] Failed to load warehouses with stock:', err);
        this.errorMessage.set(err.error?.message || err.message || 'Failed to load warehouses with stock');
        this.loading.set(false);
      }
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
      next: (res) => {
        this.addresses.set(res);
        this.loading.set(false);
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('[FulfillmentMethodModal] Failed to load addresses:', err);
        if (err.status === 404) {
          this.addresses.set([]);
          this.errorMessage.set(null);
        } else {
          this.errorMessage.set(err.error?.message || err.message || 'Failed to load shipping addresses');
        }
        this.loading.set(false);
        this.cdr.detectChanges();
      }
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
      label = warehouse?.name || '';
    } else {
      const addr = this.displayAddresses().find(a => a.id.toString() === id);
      label = addr ? `${addr.addressLine}, ${addr.cityMunicipality}, ${addr.province}`.replace(/(^[,\s]+)|([,\s]+$)/g, '') : '';
    }

    this.selectionApplied.emit({
      method,
      id,
      label,
    });
    this.close();
  }

  close() {
    this.visibleChange.emit(false);
  }

  // Real stock status derivation
  getStockStatus(warehouse: WarehouseWithStock) {
    if (this.items.length === 0) {
      return { 
        label: 'Items Not Selected', 
        severity: 'secondary' as const, 
        color: '#64748b',
        bg: '#f1f5f9'
      };
    }

    const itemStatuses = this.items.map(item => {
      const stock = warehouse.stockItems.find(s => s.variationId === item.variationId);
      const available = stock ? stock.good : 0;
      return available >= (item.qty || 0);
    });

    const allAvailable = itemStatuses.every(s => s);
    const someAvailable = itemStatuses.some(s => s);

    if (allAvailable) {
      return { 
        label: 'Ready for Pickup', 
        severity: 'success' as const, 
        color: '#22c55e',
        bg: '#f0fdf4'
      };
    }
    if (someAvailable) {
      return { 
        label: 'Partial Stock', 
        severity: 'warn' as const, 
        color: '#eab308',
        bg: '#fefce8'
      };
    }
    return { 
      label: 'Unavailable', 
      severity: 'danger' as const, 
      color: '#ef4444',
      bg: '#fef2f2'
    };
  }

  getStockItems(warehouse: WarehouseWithStock) {
    return this.items.map(item => {
      const stock = warehouse.stockItems.find(s => s.variationId === item.variationId);
      return {
        name: item.description || `Item ${item.variationId}`,
        qty: stock ? stock.good : 0,
        requestedQty: item.qty || 0
      };
    });
  }
}
