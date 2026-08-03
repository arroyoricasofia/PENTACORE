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
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-inventory-container',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, SelectModule, FormsModule],
  providers: [InventoryStore, StockMovementStore],
  templateUrl: './inventory-container.html',
  styleUrl: './inventory-container.scss',
})
export class InventoryContainer implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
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

    return filtered.map(({ id, name }) => ({ id, name }));
  });

  selectedWarehouseId = signal<string | null>(null);

  selectedWarehouseName = computed(() => {
    const list = this.warehouses();
    const id = this.selectedWarehouseId();

    if (list.length === 0) return '';
    const selected = list.find(w => w.id === id);
    return selected ? selected.name : list[0]?.name || '';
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

      untracked(() => {
        if (list.length === 0) return;

        // Default to Bulacan Warehouse for unrestricted staff or if available in list, otherwise first assigned warehouse
        const bulacanWarehouse = list.find(w => w.name.toLowerCase().includes('bulacan'));
        const defaultId = bulacanWarehouse ? bulacanWarehouse.id : list[0].id;

        const isValidUrlId = Boolean(urlId && urlId !== 'all' && list.some(w => w.id === urlId));
        const finalId = isValidUrlId ? urlId : defaultId;

        if (this.selectedWarehouseId() !== finalId) {
          this.selectedWarehouseId.set(finalId);
        }

        this.inventoryStore.patch({ warehouseId: finalId });
        this.movementStore.patch({ warehouseId: finalId });

        if (!isValidUrlId) {
          this.router.navigate([], {
            relativeTo: this.route,
            queryParams: { warehouse_id: finalId },
            queryParamsHandling: 'merge',
            replaceUrl: true,
          });
        }
      });
    });
  }

  ngOnInit(): void {
    this.titleService.setTitle(`Inventory | ${this.brandThemeService.companyName()}`);
  }

  onWarehouseChange(): void {
    const id = this.selectedWarehouseId();
    if (!id) return;

    this.inventoryStore.patch({ warehouseId: id, page: 1 });
    this.movementStore.patch({ warehouseId: id, page: 1 });

    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { warehouse_id: id, page: 1 },
      queryParamsHandling: 'merge',
    });
  }
}
