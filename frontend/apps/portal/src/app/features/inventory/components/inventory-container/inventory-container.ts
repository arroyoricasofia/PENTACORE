import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive, Router, ActivatedRoute } from '@angular/router';
import { SelectModule } from 'primeng/select';
import { FormsModule } from '@angular/forms';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { Warehouse } from '@pentacore/models';

type WarehouseOption = Pick<Warehouse, 'id' | 'name'>;

@Component({
  selector: 'app-inventory-container',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, SelectModule, FormsModule],
  templateUrl: './inventory-container.html',
  styleUrl: './inventory-container.scss',
})
export class InventoryContainer implements OnInit {
  private titleService = inject(Title);

  private warehouseApi = inject(WarehouseApiService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  warehouses = signal<WarehouseOption[]>([]);
  selectedWarehouseId: string | null = 'all';

  readonly tabs = [
    { label: 'Inventory',               routePath: 'inventory' },
    { label: 'Inventory Movements',     routePath: 'movements' },
    { label: 'Warehouse Configuration', routePath: 'configuration' },
    // { label: 'Stock Count Reporting',   routePath: 'counting' },
  ];

  ngOnInit(): void {
    this.titleService.setTitle('Inventory | Pentacore');
    this.warehouseApi.getAll().subscribe({
      next: (list) =>
        this.warehouses.set([{ id: 'all', name: 'All Warehouses' }, ...list.map(({ id, name }) => ({ id, name }))]),
      error: (err) => console.error('[InventoryContainer] Failed to load warehouses:', err),
    });

    // Read warehouse_id from URL if present
    this.route.queryParamMap.subscribe((params) => {
      this.selectedWarehouseId = params.get('warehouse_id') ?? 'all';
    });
  }

  onWarehouseChange(): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { warehouse_id: this.selectedWarehouseId === 'all' ? null : this.selectedWarehouseId, page: 1 },
      queryParamsHandling: 'merge',
    });
  }
}
