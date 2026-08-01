import { Component, effect, inject, input, model, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { DialogModule } from 'primeng/dialog';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { SkeletonModule } from 'primeng/skeleton';
import { TooltipModule } from 'primeng/tooltip';
import { Supplier, InventoryStatus } from '@pentacore/models';
import { SupplierApiService } from '../../../suppliers/services/supplier-api';

export type SupplierContactStatus = 'NOT_CONTACTED' | 'CONTACTED' | 'RESPONDED';

export interface SupplierContactEntry {
  supplier: Supplier;
  status: SupplierContactStatus;
  quantityPromised: number | null;
  updatedAt?: string | null;
}

interface InventoryItem {
  warehouseId?: string;
  variationId?: number;
  good?: number;
  reserved?: number;
  status?: InventoryStatus | string | null;
  variation?: {
    id?: number;
    name?: string | null;
    sku?: string | null;
    product?: { name?: string | null } | null;
  } | null;
}

@Component({
  selector: 'app-contact-supplier-modal',
  standalone: true,
  imports: [
    DialogModule,
    TableModule,
    ButtonModule,
    TagModule,
    InputNumberModule,
    SelectModule,
    FormsModule,
    SkeletonModule,
    TooltipModule,
    DatePipe,
  ],
  templateUrl: './contact-supplier-modal.html',
  styleUrls: ['./contact-supplier-modal.scss'],
})
export class ContactSupplierModal {
  private supplierApi = inject(SupplierApiService);
  private router = inject(Router);

  visible = model<boolean>(false);
  item = input<InventoryItem | null>(null);
  warehouseId = input<string | null>(null);
  readOnly = input<boolean>(false);

  commitmentsUpdated = output<{ variationId: number; totalSupplierStocks: number }>();

  loading = signal(false);
  saving = signal(false);
  savingRowId = signal<string | null>(null);

  onSaveRow(entry: SupplierContactEntry): void {
    const varId = this.getVariationId();
    const whId = this.getWarehouseId();

    if (!varId || !whId) return;

    this.savingRowId.set(entry.supplier.id);

    const payload = {
      warehouse_id: whId,
      commitments: [
        {
          supplier_id: entry.supplier.id,
          status: entry.status,
          quantity_promised: entry.quantityPromised,
        },
      ],
    };

    this.supplierApi.saveSupplierCommitments(varId, payload).subscribe({
      next: ({ lastUpdated, lastUpdatedBy }) => {
        this.savingRowId.set(null);
        const nowIso = new Date().toISOString();
        entry.updatedAt = nowIso;
        if (lastUpdated) {
          this.lastUpdated.set(lastUpdated);
        } else {
          this.lastUpdated.set(nowIso);
        }
        if (lastUpdatedBy) {
          this.lastUpdatedBy.set(lastUpdatedBy);
        }
        this.originalMap.set(entry.supplier.id, {
          status: entry.status,
          quantityPromised: entry.quantityPromised,
        });

        const totalSupplierStocks = this.entries().reduce((sum, e) => sum + (e.quantityPromised || 0), 0);
        this.commitmentsUpdated.emit({ variationId: varId, totalSupplierStocks });
      },
      error: () => this.savingRowId.set(null),
    });
  }
  entries = signal<SupplierContactEntry[]>([]);
  lastUpdated = signal<string | null>(null);
  lastUpdatedBy = signal<string | null>(null);

  private originalMap = new Map<string, { status: SupplierContactStatus; quantityPromised: number | null }>();

  readonly contactStatusOptions: { label: string; value: SupplierContactStatus }[] = [
    { label: 'Not Contacted', value: 'NOT_CONTACTED' },
    { label: 'Contacted', value: 'CONTACTED' },
    { label: 'Responded', value: 'RESPONDED' },
  ];

  constructor() {
    effect(() => {
      if (this.visible()) {
        this.loadSuppliers();
      } else {
        this.entries.set([]);
        this.originalMap.clear();
      }
    });
  }

  private getVariationId(): number | null {
    const item = this.item();
    return item?.variationId ?? item?.variation?.id ?? null;
  }

  private getWarehouseId(): string | null {
    return this.warehouseId() ?? this.item()?.warehouseId ?? null;
  }

  private loadSuppliers(): void {
    const varId = this.getVariationId();
    const whId = this.getWarehouseId();

    this.loading.set(true);

    if (!varId || !whId) {
      this.supplierApi
        .getAll({ page: 1, include_deleted: false })
        .pipe(finalize(() => this.loading.set(false)))
        .subscribe({
          next: ({ suppliers }) => {
            this.originalMap.clear();
            const list = Array.isArray(suppliers) ? suppliers : [];
            this.entries.set(
              list.map(s => {
                this.originalMap.set(s.id, { status: 'NOT_CONTACTED', quantityPromised: null });
                return {
                  supplier: s,
                  status: 'NOT_CONTACTED' as SupplierContactStatus,
                  quantityPromised: null,
                };
              })
            );
          },
          error: err => console.error(err),
        });
      return;
    }

    this.supplierApi
      .getSupplierCommitments(varId, whId)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ commitments, lastUpdated, lastUpdatedBy }) => {
          this.originalMap.clear();
          this.lastUpdated.set(lastUpdated ?? null);
          this.lastUpdatedBy.set(lastUpdatedBy ?? null);
          const list = Array.isArray(commitments) ? commitments : [];
          this.entries.set(
            list.map(item => {
              this.originalMap.set(item.supplier.id, {
                status: item.status,
                quantityPromised: item.quantityPromised,
              });
              return {
                supplier: item.supplier,
                status: item.status,
                quantityPromised: item.quantityPromised,
                updatedAt: item.updatedAt ?? null,
              };
            })
          );
        },
        error: err => console.error(err),
      });
  }

  getStatusColor(status: SupplierContactStatus): string {
    switch (status) {
      case 'CONTACTED': return '#f59e0b';
      case 'RESPONDED': return '#22c55e';
      default: return '#94a3b8';
    }
  }

  getStatusSeverity(status: SupplierContactStatus): 'secondary' | 'warn' | 'success' {
    switch (status) {
      case 'CONTACTED': return 'warn';
      case 'RESPONDED': return 'success';
      default: return 'secondary';
    }
  }

  getStatusLabel(status: SupplierContactStatus): string {
    switch (status) {
      case 'CONTACTED': return 'Contacted';
      case 'RESPONDED': return 'Responded';
      default: return 'Not Contacted';
    }
  }

  getSupplierAddress(supplier: Supplier): string {
    const a = supplier.address;
    if (!a) return '—';
    const parts = [a.addressLine, a.barangay, a.cityMunicipality, a.province]
      .filter(Boolean)
      .join(', ');
    return parts || '—';
  }

  getShortfall(): number {
    const item = this.item();
    if (!item) return 0;
    const net = (item.good ?? 0) - (item.reserved ?? 0);
    return net < 0 ? Math.abs(net) : 0;
  }

  isEntryChanged(entry: SupplierContactEntry): boolean {
    const orig = this.originalMap.get(entry.supplier.id);
    if (!orig) return false;
    return orig.status !== entry.status || orig.quantityPromised !== entry.quantityPromised;
  }

  onUndoStep(entry: SupplierContactEntry): void {
    const orig = this.originalMap.get(entry.supplier.id);
    if (orig) {
      entry.status = orig.status;
      entry.quantityPromised = orig.quantityPromised;
    }
  }

  onQuantityChange(entry: SupplierContactEntry): void {
    if (entry.quantityPromised && entry.quantityPromised > 0 && entry.status !== 'RESPONDED') {
      entry.status = 'RESPONDED';
    }
  }

  onAdvanceStep(entry: SupplierContactEntry): void {
    if (entry.status === 'NOT_CONTACTED') {
      entry.status = 'CONTACTED';
    } else if (entry.status === 'CONTACTED') {
      entry.status = 'RESPONDED';
    }
  }

  onSaveChanges(): void {
    const varId = this.getVariationId();
    const whId = this.getWarehouseId();

    if (!varId || !whId) {
      this.close();
      return;
    }

    this.saving.set(true);

    const payload = {
      warehouse_id: whId,
      commitments: this.entries().map(e => ({
        supplier_id: e.supplier.id,
        status: e.status,
        quantity_promised: e.quantityPromised,
      })),
    };

    this.supplierApi.saveSupplierCommitments(varId, payload).subscribe({
      next: ({ lastUpdated, lastUpdatedBy }) => {
        this.saving.set(false);
        if (lastUpdated) {
          this.lastUpdated.set(lastUpdated);
        }
        if (lastUpdatedBy) {
          this.lastUpdatedBy.set(lastUpdatedBy);
        }
        for (const e of this.entries()) {
          this.originalMap.set(e.supplier.id, {
            status: e.status,
            quantityPromised: e.quantityPromised,
          });
        }
        this.close();
      },
      error: () => this.saving.set(false),
    });
  }

  getPoType(): 'BACKORDER' | 'GENERAL' | 'RESTOCK' {
    const item = this.item();
    if (!item) return 'RESTOCK';

    const status = item.status || (item as unknown as { status?: string }).status;
    const netGood = (item.good ?? 0) - (item.reserved ?? 0);

    if (status === InventoryStatus.BACKORDER || status === 'backorder' || netGood < 0) {
      return 'BACKORDER';
    }

    if (status === InventoryStatus.IN_STOCK || status === 'in_stock') {
      return 'GENERAL';
    }

    if (!status && netGood > 0) {
      return 'GENERAL';
    }

    return 'RESTOCK';
  }

  onIssuePO(targetEntry?: SupplierContactEntry): void {
    const whId = this.getWarehouseId();
    const varId = this.getVariationId();
    const deficitShortfall = this.getShortfall();

    const respondedEntry = this.entries().find(
      e => e.status === 'RESPONDED' || (e.quantityPromised && e.quantityPromised > 0)
    );
    const chosenEntry = targetEntry || respondedEntry;
    const targetSupplierId = chosenEntry?.supplier.id || this.entries()[0]?.supplier.id;

    const promisedQty = chosenEntry?.quantityPromised;
    const requestAmount = promisedQty && promisedQty > 0 ? promisedQty : deficitShortfall > 0 ? deficitShortfall : 1;

    this.close();
    this.router.navigate(['/purchase-orders/create'], {
      queryParams: {
        warehouse_id: whId || undefined,
        variation_id: varId || undefined,
        shortfall: requestAmount,
        supplier_id: targetSupplierId || undefined,
        po_type: this.getPoType(),
      },
    });
  }

  close(): void {
    this.visible.set(false);
  }
}


