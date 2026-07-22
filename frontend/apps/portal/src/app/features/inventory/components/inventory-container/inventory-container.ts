import { Title } from '@angular/platform-browser';
import { Component, computed, effect, inject, OnInit, signal, untracked } from '@angular/core';
import {
  RouterOutlet,
  RouterLink,
  RouterLinkActive,
  Router,
  ActivatedRoute,
} from '@angular/router';
import { SelectModule } from 'primeng/select';
import { FormsModule } from '@angular/forms';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { PermissionAction, Warehouse } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import { InventoryStore } from '../../store/inventory.store';
import { StockMovementStore } from '../../store/stock-movement.store';
import { toSignal } from '@angular/core/rxjs-interop';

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

  private allWarehouses = signal<Warehouse[]>([]);

  warehouses = computed(() => {
    const list = this.allWarehouses();
    const user = this.auth.currentUser();
    const scopedWarehouses = user?.accessContext?.warehouses || [];

    // Fallback to accessContext if full API list is unavailable (e.g. 403 Forbidden)
    const baseList = list.length > 0 ? list : scopedWarehouses;

    if (baseList.length === 0) return [];

    const isRestricted = this.auth.isWarehouseRestricted();
    const allowedIds = this.auth.allowedWarehouseIds() || [];

    const filtered = isRestricted ? baseList.filter(w => allowedIds.includes(w.id)) : baseList;

    const options = filtered.map(({ id, name }) => ({ id, name }));

    if (filtered.length > 1) {
      return [{ id: 'all', name: 'All Warehouses' }, ...options];
    }
    return options;
  });

  selectedWarehouseId = signal<string | null>('all');

  selectedWarehouseName = computed(() => {
    const list = this.warehouses();
    const id = this.selectedWarehouseId();

    if (list.length === 0) return '';

    // If only one warehouse, always show its name regardless of ID sync
    if (list.length === 1) {
      return list[0].name;
    }

    if (!id || id === 'all') {
      return 'All Warehouses';
    }

    const selected = list.find(w => w.id === id);
    return selected ? selected.name : '';
  });

  readonly allTabs = [
    {
      label: 'Inventory',
      routePath: 'inventory',
      permission: PermissionAction.INVENTORY_READ,
    },
    {
      label: 'Inventory Movements',
      routePath: 'movements',
      permission: PermissionAction.INVENTORY_READ,
    },
    {
      label: 'Warehouse Configuration',
      routePath: 'configuration',
      permission: PermissionAction.INVENTORY_UPDATE,
    },
  ];

  tabs = computed(() => this.allTabs.filter(tab => this.auth.hasPermission(tab.permission)));

  constructor() {
    const paramsSignal = toSignal(this.route.queryParams);

    // Effect 1: Load warehouses when user is authenticated
    effect(() => {
      const user = this.auth.currentUser();
      if (user) {
        untracked(() => {
          const hasFullAccess = this.auth.hasPermission(PermissionAction.WAREHOUSE_READ);
          const warehouses$ = hasFullAccess
            ? this.warehouseApi.getAll()
            : this.warehouseApi.getMyWarehouses();

          warehouses$.subscribe({
            next: data => this.allWarehouses.set(data),
            error: err => console.error('InventoryContainer: Failed to load warehouses', err),
          });
        });
      }
    });

    // Effect 2: Reactively sync the selection and store state
    effect(() => {
      const list = this.warehouses();
      const params = paramsSignal() || {};
      const urlId = params['warehouse_id'];
      const currentUrl = this.router.url;
      const isConfigPage = currentUrl.includes('/configuration');

      untracked(() => {
        let finalId = 'all';
        if (urlId) {
          finalId = urlId;
        } else if (list.length > 0) {
          // Default to 'all' if available, otherwise first warehouse
          const hasAll = list.some(w => w.id === 'all');

          if (isConfigPage && hasAll && list.length > 1) {
            // If on config page and 'all' is selected, auto-select the first REAL warehouse
            finalId = list.find(w => w.id !== 'all')?.id || 'all';
          } else {
            finalId = hasAll ? 'all' : list[0].id;
          }
        }

        if (this.selectedWarehouseId() !== finalId) {
          this.selectedWarehouseId.set(finalId);
        }

        const storeId = finalId === 'all' ? null : finalId;
        this.inventoryStore.patch({ warehouseId: storeId });
        this.movementStore.patch({ warehouseId: storeId });
      });
    });
  }

  ngOnInit(): void {
    this.titleService.setTitle('Inventory | Pentacore');
  }

  onWarehouseChange(): void {
    const id = this.selectedWarehouseId();
    const storeId = id === 'all' ? null : id;
    this.inventoryStore.patch({ warehouseId: storeId, page: 1 });
    this.movementStore.patch({ warehouseId: storeId, page: 1 });

    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { warehouse_id: id === 'all' ? null : id, page: 1 },
      queryParamsHandling: 'merge',
    });
  }
}
