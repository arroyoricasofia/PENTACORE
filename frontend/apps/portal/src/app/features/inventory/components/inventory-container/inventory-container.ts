import { Title } from '@angular/platform-browser';
import { Component, computed, effect, inject, OnInit, signal, untracked } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive, Router, ActivatedRoute } from '@angular/router';
import { SelectModule } from 'primeng/select';
import { FormsModule } from '@angular/forms';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { Warehouse } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';

import { InventoryStore } from '../../store/inventory.store';
import { StockMovementStore } from '../../store/stock-movement.store';

import { toSignal } from '@angular/core/rxjs-interop';

type WarehouseOption = Pick<Warehouse, 'id' | 'name'>;

@Component({
  selector: 'app-inventory-container',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, SelectModule, FormsModule],
  providers: [InventoryStore, StockMovementStore],
  templateUrl: './inventory-container.html',
  styleUrl: './inventory-container.scss',
})
export class InventoryContainer implements OnInit {
  private titleService = inject(Title);

  private warehouseApi = inject(WarehouseApiService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  protected auth = inject(AuthService);
  protected inventoryStore = inject(InventoryStore);
  protected movementStore = inject(StockMovementStore);

  warehouses = signal<WarehouseOption[]>([]);
  selectedWarehouseId: string | null = 'all';

  selectedWarehouseName = computed(() => {
    const list = this.warehouses();
    const selected = list.find((w) => w.id === this.selectedWarehouseId);
    return selected ? selected.name : '';
  });

  readonly tabs = [
    { label: 'Inventory',               routePath: 'inventory' },
    { label: 'Inventory Movements',     routePath: 'movements' },
    { label: 'Warehouse Configuration', routePath: 'configuration' },
    // { label: 'Stock Count Reporting',   routePath: 'counting' },
  ];

  constructor() {
    const warehouses = this.warehouses;
    const paramsSignal = toSignal(this.route.queryParams);

    // Reactively sync the selection and store state
    effect(() => {
      const list = warehouses();
      const params = paramsSignal() || {};
      const urlId = params['warehouse_id'];
      
      untracked(() => {
        let finalId = 'all';
        if (urlId) {
          finalId = urlId;
        } else if (list.length > 0) {
          // Default to 'all' if available, otherwise first warehouse
          finalId = list.some(w => w.id === 'all') ? 'all' : list[0].id;
        }

        if (this.selectedWarehouseId !== finalId) {
          this.selectedWarehouseId = finalId;
        }

        const storeId = finalId === 'all' ? null : finalId;
        this.inventoryStore.patch({ warehouseId: storeId });
        this.movementStore.patch({ warehouseId: storeId });
      });
    });
  }

  ngOnInit(): void {
    this.titleService.setTitle('Inventory | Pentacore');
    this.warehouseApi.getAll().subscribe({
      next: (list) => {
        const isRestricted = this.auth.isWarehouseRestricted();
        const allowedIds = this.auth.allowedWarehouseIds() || [];
        
        const filtered = isRestricted 
          ? list.filter(w => allowedIds.includes(w.id))
          : list;

        const options = filtered.map(({ id, name }) => ({ id, name }));
        
        // Only include "All Warehouses" if there's more than one warehouse to choose from
        if (filtered.length > 1) {
          this.warehouses.set([{ id: 'all', name: 'All Warehouses' }, ...options]);
        } else {
          this.warehouses.set(options);
        }
      },
      error: (err) => console.error('[InventoryContainer] Failed to load warehouses:', err),
    });
  }

  onWarehouseChange(): void {
    const storeId = this.selectedWarehouseId === 'all' ? null : this.selectedWarehouseId;
    this.inventoryStore.patch({ warehouseId: storeId, page: 1 });
    this.movementStore.patch({ warehouseId: storeId, page: 1 });

    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { warehouse_id: this.selectedWarehouseId === 'all' ? null : this.selectedWarehouseId, page: 1 },
      queryParamsHandling: 'merge',
    });
  }
}
