import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnChanges,
  OnDestroy,
  inject,
  ChangeDetectorRef,
  SimpleChanges,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { SkeletonModule } from 'primeng/skeleton';
import { Subject, Subscription } from 'rxjs';
import { debounceTime } from 'rxjs/operators';
import { SupplierApiService } from '../../services/supplier-api';
import type { SupplierStockIndexRow } from '@pentacore/models';

export interface SelectedVariation {
  variationId: number;
  name: string;
  sku: string;
  productName: string;
}

@Component({
  selector: 'app-select-variation-modal',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    DialogModule,
    InputTextModule,
    InputGroupModule,
    InputGroupAddonModule,
    SkeletonModule,
  ],
  templateUrl: './select-variation-modal.html',
  styleUrl: './select-variation-modal.scss',
})
export class SelectVariationModal implements OnChanges, OnDestroy {
  @Input() visible = false;
  @Input() supplierId = '';
  @Output() selected = new EventEmitter<SelectedVariation>();
  @Output() cancelled = new EventEmitter<void>();

  private supplierApi = inject(SupplierApiService);
  private cdr = inject(ChangeDetectorRef);

  rows: SupplierStockIndexRow[] = [];
  isLoading = false;
  query = '';
  page = 1;
  readonly pageSize = 15;
  totalRecords = 0;

  private searchSubject = new Subject<void>();
  private searchSub?: Subscription;

  get totalPages(): number {
    return Math.ceil(this.totalRecords / this.pageSize) || 1;
  }

  get hasPrev(): boolean { return this.page > 1; }
  get hasNext(): boolean { return this.page < this.totalPages; }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible']) {
      if (this.visible) {
        this.query = '';
        this.page = 1;
        this.setupSearch();
        this.load();
      } else {
        this.searchSub?.unsubscribe();
      }
    }
  }

  ngOnDestroy(): void {
    this.searchSub?.unsubscribe();
  }

  private setupSearch(): void {
    this.searchSub?.unsubscribe();
    this.searchSub = this.searchSubject.pipe(debounceTime(300)).subscribe(() => {
      this.page = 1;
      this.load();
    });
  }

  onQueryChange(): void {
    this.searchSubject.next();
  }

  load(): void {
    if (!this.supplierId) return;
    this.isLoading = true;
    this.cdr.detectChanges();

    this.supplierApi
      .indexSupplierStocks({
        supplier_id: this.supplierId,
        query: this.query || undefined,
        page: this.page,
        page_size: this.pageSize,
      })
      .subscribe({
        next: res => {
          this.rows = res.supplierStocks;
          this.totalRecords = res.meta?.total ?? res.supplierStocks.length;
          this.isLoading = false;
          this.cdr.detectChanges();
        },
        error: () => {
          this.isLoading = false;
          this.cdr.detectChanges();
        },
      });
  }

  prevPage(): void {
    if (this.hasPrev) { this.page--; this.load(); }
  }

  nextPage(): void {
    if (this.hasNext) { this.page++; this.load(); }
  }

  select(row: SupplierStockIndexRow): void {
    this.selected.emit({
      variationId: row.id,
      name: row.name ?? '',
      sku: row.sku ?? '',
      productName: row.product?.name ?? '',
    });
  }

  cancel(): void {
    this.cancelled.emit();
  }
}
