import { Title } from '@angular/platform-browser';
import { ChangeDetectorRef, Component, inject, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { ButtonModule } from 'primeng/button';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { AutoCompleteCompleteEvent, AutoCompleteModule } from 'primeng/autocomplete';
import { ConfirmationService, MessageService } from 'primeng/api';
import { SupplierApiService } from '../../services/supplier-api';
import { PermissionAction, Supplier } from '@pentacore/models';
import { SuppliersIndexRequestRaw } from '@pentacore/validators';
import { Subject, takeUntil } from 'rxjs';
import { AuthService } from '../../../../core/services/auth-service';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-suppliers-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    TableModule,
    ToastModule,
    ConfirmDialogModule,
    InputGroupModule,
    InputGroupAddonModule,
    AutoCompleteModule,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './suppliers-page.html',
  styleUrl: './suppliers-page.scss',
})
export class SuppliersPage implements OnInit, OnDestroy {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);

  private router = inject(Router);
  private supplierApi = inject(SupplierApiService);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);
  private cdr = inject(ChangeDetectorRef);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;
  private destroy$ = new Subject<void>();

  suppliers: Supplier[] = [];
  isLoading = true;

  searchQuery = '';
  searchSuggestions: string[] = [];

  pageSize = 10;
  currentPage = 0;
  totalRecords = 0;

  ngOnInit(): void {
    this.titleService.setTitle(`Suppliers | ${this.brandThemeService.companyName()}`);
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
    this.currentPage = Math.floor(newFirst / newPageSize);
    this.pageSize = newPageSize;
    this.loadSuppliers();
  }

  onSearch(event: AutoCompleteCompleteEvent): void {
    const query = event.query.toLowerCase();
    this.searchSuggestions = [
      ...new Set(
        this.suppliers
          .filter(
            s =>
              s.name?.toLowerCase().includes(query) ||
              s.email?.toLowerCase().includes(query) ||
              s.phoneNumber?.toLowerCase().includes(query)
          )
          .flatMap(s => [s.name, s.email ?? '', s.phoneNumber ?? ''])
          .filter(Boolean)
      ),
    ];
  }

  get filteredSuppliers(): Supplier[] {
    if (!this.searchQuery) return this.suppliers;
    const q = this.searchQuery.toLowerCase();
    return this.suppliers.filter(
      s =>
        s.name?.toLowerCase().includes(q) ||
        s.email?.toLowerCase().includes(q) ||
        s.phoneNumber?.toLowerCase().includes(q)
    );
  }

  onSearchClear(): void {
    this.searchQuery = '';
  }

  onCreateNewSource(): void {
    this.router.navigate(['/suppliers/create']);
  }

  onEditSupplier(supplier: Supplier): void {
    this.router.navigate(['/suppliers/edit', supplier.id]);
  }

  onDeleteSupplier(supplier: Supplier): void {
    this.confirmationService.confirm({
      message: `Are you sure you want to delete supplier "${supplier.name}"?`,
      header: 'Confirm Deletion',
      icon: 'pi pi-exclamation-triangle',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.supplierApi.delete(supplier.id).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Supplier deleted successfully.',
            });
            this.loadSuppliers();
          },
          error: (err: HttpErrorResponse) => {
            const detail = err.error?.message || 'Failed to delete supplier.';
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail,
            });
          },
        });
      },
    });
  }

  formatAddress(supplier: Supplier): string {
    if (!supplier.address) return '';
    const parts = [
      supplier.address.street,
      supplier.address.cityMunicipality,
      supplier.address.province,
    ].filter(Boolean);
    return parts.join(', ');
  }
}
