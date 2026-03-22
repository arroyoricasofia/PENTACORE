import { Component, inject, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TableModule, TableLazyLoadEvent } from 'primeng/table';
import { SupplierApiService } from '../../services/supplier-api';
import { Supplier } from '@pentacore/models';
import { SuppliersIndexRequestRaw } from '@pentacore/validators';
import { Subject, takeUntil } from 'rxjs';

@Component({
  selector: 'app-suppliers-page',
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    TableModule,
  ],
  templateUrl: './suppliers-page.html',
  styleUrl: './suppliers-page.scss',
})
export class SuppliersPage implements OnInit, OnDestroy {
  private router = inject(Router);
  private supplierApi = inject(SupplierApiService);
  private cdr = inject(ChangeDetectorRef);
  private destroy$ = new Subject<void>();

  suppliers: Supplier[] = [];
  
  pageSize = 10;
  currentPage = 0;
  totalRecords = 0;

  ngOnInit(): void {
    this.loadSuppliers();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadSuppliers(): void {
    const params: SuppliersIndexRequestRaw = {
      page: this.currentPage + 1,
      include_deleted: false,
    };

    this.supplierApi.getAll(params).pipe(takeUntil(this.destroy$)).subscribe({
      next: (response) => {
        this.suppliers = response.suppliers;
        this.totalRecords = response.meta.total;
        this.cdr.detectChanges();
      }
    });
  }

  onPageChange(event: TableLazyLoadEvent): void {
    const newPageSize = event.rows ?? 10;
    const newFirst = event.first ?? 0;
    const newPage = Math.floor(newFirst / newPageSize);
    
    // Only fetch if page or rows change. PrimeNG fires lazy load on init initially
    // but we already called loadSuppliers in ngOnInit. Wait, actually if lazy=true,
    // p-table might fire onLazyLoad initially. Let's just update and load.
    this.currentPage = newPage;
    this.pageSize = newPageSize;
    this.loadSuppliers();
  }

  onCreateNewSource(): void {
    this.router.navigate(['/receiving/suppliers/create']);
  }

  onEditSupplier(supplier: Supplier): void {
    this.router.navigate(['/receiving/edit/supplier_id'], {
      queryParams: { id: supplier.id },
    });
  }

  navigateToReceive(): void {
    this.router.navigate(['/receiving']);
  }
}
