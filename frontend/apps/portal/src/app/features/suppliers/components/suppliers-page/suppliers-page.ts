import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { ButtonModule } from 'primeng/button';
import { TableModule, TableLazyLoadEvent } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { SupplierApiService } from '../../services/supplier-api';
import { Supplier, PermissionAction } from '@pentacore/models';
import { SuppliersIndexRequestRaw } from '@pentacore/validators';
import { Subject, takeUntil } from 'rxjs';
import { AuthService } from '../../../../core/services/auth-service';

@Component({
  selector: 'app-suppliers-page',
  imports: [CommonModule, FormsModule, ButtonModule, TableModule, ToastModule],
  providers: [MessageService],
  templateUrl: './suppliers-page.html',
  styleUrl: './suppliers-page.scss',
})
export class SuppliersPage implements OnInit, OnDestroy {
  private titleService = inject(Title);

  private router = inject(Router);
  private supplierApi = inject(SupplierApiService);
  private messageService = inject(MessageService);
  private cdr = inject(ChangeDetectorRef);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;
  private destroy$ = new Subject<void>();

  suppliers: Supplier[] = [];
  isLoading = true;

  pageSize = 10;
  currentPage = 0;
  totalRecords = 0;

  ngOnInit(): void {
    this.titleService.setTitle('Suppliers | Pentacore');
    this.loadSuppliers();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadSuppliers(): void {
    this.isLoading = true;
    const params: SuppliersIndexRequestRaw = {
      page: this.currentPage + 1,
      include_deleted: false,
    };

    this.supplierApi
      .getAll(params)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: response => {
          this.suppliers = response.suppliers;
          this.totalRecords = response.meta.total;
          this.isLoading = false;
          this.cdr.detectChanges();
        },
        error: (err: HttpErrorResponse) => {
          const detail =
            typeof err.error?.message === 'string'
              ? err.error.message
              : typeof err.error === 'string'
                ? err.error
                : 'Failed to load suppliers.';
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail,
          });
          this.isLoading = false;
          this.cdr.detectChanges();
        },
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
