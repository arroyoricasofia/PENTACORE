import { Title } from '@angular/platform-browser';
import {
  ChangeDetectorRef,
  Component,
  inject,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { ButtonModule } from 'primeng/button';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { SkeletonModule } from 'primeng/skeleton';
import { TooltipModule } from 'primeng/tooltip';
import { MenuModule } from 'primeng/menu';
import { PopoverModule } from 'primeng/popover';
import { DialogModule } from 'primeng/dialog';
import { ConfirmationService, MenuItem, MessageService } from 'primeng/api';
import { Subject, Subscription, finalize, takeUntil } from 'rxjs';
import { debounceTime } from 'rxjs/operators';
import {
  PermissionAction,
  PurchaseOrderType,
  Supplier,
  SupplierStockIndexRow,
  Category,
  SubCategory,
  UndeliveredPurchaseOrderItem,
  Meta,
} from '@pentacore/models';
import {
  SupplierStocksIndexRequestRaw,
  UpdateSupplierStocksRequestRaw,
} from '@pentacore/validators';
import { SupplierApiService } from '../../services/supplier-api';
import { CategoriesApiService } from '../../../categories/services/categories-api';
import { AuthService } from '../../../../core/services/auth-service';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import {
  SelectVariationModal,
  SelectedVariation,
} from '../select-variation-modal/select-variation-modal';

export interface EditableSupplierStockRow extends SupplierStockIndexRow {
  isEditing?: boolean;
  editQuantityPromised: number | null;
  editPrice: number | null;
  isSaving?: boolean;
}

type TagSeverity = 'success' | 'secondary' | 'info' | 'warn' | 'danger' | 'contrast';

@Component({
  selector: 'app-supplier-details-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DatePipe,
    DecimalPipe,
    CurrencyPipe,
    ButtonModule,
    TableModule,
    ToastModule,
    ConfirmDialogModule,
    InputGroupModule,
    InputGroupAddonModule,
    InputTextModule,
    InputNumberModule,
    SelectModule,
    TagModule,
    SkeletonModule,
    TooltipModule,
    MenuModule,
    PopoverModule,
    DialogModule,
    SelectVariationModal,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './supplier-details-page.html',
  styleUrl: './supplier-details-page.scss',
})
export class SupplierDetailsPage implements OnInit, OnDestroy {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private supplierApi = inject(SupplierApiService);
  private categoriesApi = inject(CategoriesApiService);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);
  private cdr = inject(ChangeDetectorRef);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;
  readonly PurchaseOrderType = PurchaseOrderType;
  protected readonly Math = Math;

  private destroy$ = new Subject<void>();

  supplierId = '';
  supplier: Supplier | null = null;
  isLoadingSupplier = true;
  apiError: string | null = null;
  isDeleting = false;
  activeActionRow: EditableSupplierStockRow | null = null;

  products: EditableSupplierStockRow[] = [];
  isLoadingProducts = false;
  productsTotalRecords = 0;
  productsPageSize = 10;
  productsCurrentPage = 0;
  isProductsCollapsed = false;

  categories: Category[] = [];
  subCategories: SubCategory[] = [];
  isLoadingSubCategories = false;

  selectedCategoryId: number | null = null;
  selectedSubCategoryId: number | null = null;
  selectedStatus: string | null = null;

  readonly statusFilterOptions = [
    { label: 'All Statuses', value: null },
    { label: 'Active', value: 'RESPONDED' },
    { label: 'No Record', value: 'NOT_CONTACTED' },
  ];

  productsSearchQuery = '';
  private searchSubject = new Subject<void>();
  private searchSub?: Subscription;

  // ── Credit state ───────────────────────────────────────────────
  showAddCreditDialog    = false;
  showDeductCreditDialog = false;
  creditAdjustAmount: number | null = null;
  isAdjustingCredit      = false;

  // ── Undelivered items state ─────────────────────────────────────
  undeliveredItems:        UndeliveredPurchaseOrderItem[] = [];
  undeliveredMeta:         Meta | null = null;
  undeliveredPage          = 1;
  readonly undeliveredPageSize = 10;
  undeliveredQuery         = '';
  isLoadingUndelivered     = false;
  isUndeliveredCollapsed   = false;
  showUndeliveredDialog    = false;
  undeliveredDialogMode:   'add' | 'edit' = 'add';
  undeliveredEditRow:      UndeliveredPurchaseOrderItem | null = null;
  undeliveredAdjustAmount  = 0;
  undeliveredDirection:    'add' | 'decrease' = 'add';
  isSubmittingUndelivered  = false;
  showSelectVariationModal = false;
  selectedVariationId:     number | null = null;
  selectedVariationLabel   = '';
  selectedVariationSku     = '';
  private undeliveredSearchSubject = new Subject<void>();
  private undeliveredSearchSub?: Subscription;

  ngOnInit(): void {
    this.titleService.setTitle(`Supplier Details | ${this.brandThemeService.companyName()}`);
    this.checkToastMessage();

    this.supplierId =
      this.route.snapshot?.paramMap?.get('supplier_id') ??
      this.route.snapshot?.paramMap?.get('id') ??
      '';

    if (!this.supplierId) {
      this.apiError = 'Supplier ID not found.';
      this.isLoadingSupplier = false;
      return;
    }

    this.loadSupplier();
    this.loadCategories();

    this.searchSub = this.searchSubject.pipe(debounceTime(300)).subscribe(() => {
      this.productsCurrentPage = 0;
      this.loadProducts();
    });

    this.undeliveredSearchSub = this.undeliveredSearchSubject.pipe(debounceTime(350)).subscribe(() => {
      this.undeliveredPage = 1;
      this.loadUndeliveredItems();
    });

    this.loadUndeliveredItems();
  }

  private checkToastMessage(): void {
    this.route.queryParams.pipe(takeUntil(this.destroy$)).subscribe(params => {
      const toast = params['toast'];
      if (toast === 'created') {
        setTimeout(() => {
          this.messageService.add({
            severity: 'success',
            summary: 'Supplier Created',
            detail: 'The supplier has been created successfully.',
            life: 4000,
          });
          this.cdr.markForCheck();
        });
        this.router.navigate([], {
          relativeTo: this.route,
          queryParams: { toast: null },
          queryParamsHandling: 'merge',
          replaceUrl: true,
        });
      } else if (toast === 'updated') {
        setTimeout(() => {
          this.messageService.add({
            severity: 'success',
            summary: 'Supplier Updated',
            detail: 'The supplier details have been updated successfully.',
            life: 4000,
          });
          this.cdr.markForCheck();
        });
        this.router.navigate([], {
          relativeTo: this.route,
          queryParams: { toast: null },
          queryParamsHandling: 'merge',
          replaceUrl: true,
        });
      }
    });
  }

  ngOnDestroy(): void {
    this.searchSub?.unsubscribe();
    this.undeliveredSearchSub?.unsubscribe();
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadSupplier(): void {
    this.isLoadingSupplier = true;
    this.apiError = null;

    this.supplierApi
      .get(this.supplierId)
      .pipe(
        finalize(() => {
          this.isLoadingSupplier = false;
          this.cdr.markForCheck();
        }),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: supplier => {
          this.supplier = supplier;
          if (supplier?.name) {
            this.titleService.setTitle(
              `${supplier.name} | Suppliers | ${this.brandThemeService.companyName()}`
            );
          }
          this.loadProducts();
        },
        error: (err: HttpErrorResponse) => {
          const detail =
            typeof err.error?.message === 'string'
              ? err.error.message
              : typeof err.error === 'string'
                ? err.error
                : 'Failed to load supplier details.';
          this.apiError = detail;
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail,
          });
        },
      });
  }

  loadCategories(): void {
    this.categoriesApi
      .getAll()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: cats => {
          this.categories = cats;
          this.cdr.markForCheck();
        },
        error: () => { /* non-critical */ },
      });
  }

  onCategoryChange(categoryId: number | null): void {
    this.selectedCategoryId = categoryId;
    this.selectedSubCategoryId = null;
    this.subCategories = [];
    this.productsCurrentPage = 0;

    if (categoryId !== null) {
      this.isLoadingSubCategories = true;
      this.categoriesApi
        .getSubCategories(categoryId)
        .pipe(
          finalize(() => {
            this.isLoadingSubCategories = false;
            this.cdr.markForCheck();
          }),
          takeUntil(this.destroy$)
        )
        .subscribe({
          next: subs => {
            this.subCategories = subs;
          },
          error: () => { /* non-critical */ },
        });
    }

    this.loadProducts();
  }

  onSubCategoryChange(subCategoryId: number | null): void {
    this.selectedSubCategoryId = subCategoryId;
    this.productsCurrentPage = 0;
    this.loadProducts();
  }

  onStatusFilterChange(): void {
    this.productsCurrentPage = 0;
    this.loadProducts();
  }

  clearFilters(): void {
    this.selectedCategoryId = null;
    this.selectedSubCategoryId = null;
    this.selectedStatus = null;
    this.subCategories = [];
    this.productsCurrentPage = 0;
    this.loadProducts();
  }

  get hasActiveFilters(): boolean {
    return (
      this.selectedCategoryId !== null ||
      this.selectedSubCategoryId !== null ||
      this.selectedStatus !== null
    );
  }

  get categoryOptions(): { label: string; value: number | null }[] {
    return [
      { label: 'All Categories', value: null },
      ...this.categories.map(c => ({ label: c.name, value: c.id })),
    ];
  }

  get subCategoryOptions(): { label: string; value: number | null }[] {
    return [
      { label: 'All Subcategories', value: null },
      ...this.subCategories.map(s => ({ label: s.name, value: s.id })),
    ];
  }

  onProductsSearchInput(): void {
    this.searchSubject.next();
  }

  onProductsSearchClear(): void {
    this.productsSearchQuery = '';
    this.productsCurrentPage = 0;
    this.loadProducts();
  }
  loadProducts(): void {
    if (!this.supplierId) return;

    this.isLoadingProducts = true;
    const params: SupplierStocksIndexRequestRaw = {
      supplier_id: this.supplierId,
      page: this.productsCurrentPage + 1,
      page_size: this.productsPageSize,
      query: this.productsSearchQuery.trim() || undefined,
      category: this.selectedCategoryId ?? undefined,
      sub_category: this.selectedSubCategoryId ?? undefined,
    };

    this.supplierApi
      .indexSupplierStocks(params)
      .pipe(
        finalize(() => {
          this.isLoadingProducts = false;
          this.cdr.markForCheck();
        }),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: response => {
          let rows = response.supplierStocks ?? [];
          if (this.selectedStatus) {
            const status = this.selectedStatus;
            rows = rows.filter(r => {
              const rowStatus = r.supplierStock?.status ?? 'NOT_CONTACTED';
              return rowStatus === status;
            });
          }
          this.products = rows.map(r => this.toEditableRow(r));
          this.productsTotalRecords = this.selectedStatus
            ? rows.length
            : (response.meta?.total ?? 0);
        },
        error: (err: HttpErrorResponse) => {
          const detail =
            typeof err.error?.message === 'string'
              ? err.error.message
              : typeof err.error === 'string'
                ? err.error
                : 'Failed to load supplier products.';
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail,
          });
        },
      });
  }

  private toEditableRow(row: SupplierStockIndexRow): EditableSupplierStockRow {
    const stock = row.supplierStock;
    return {
      ...row,
      isEditing: false,
      editQuantityPromised: stock?.quantityPromised ?? null,
      editPrice: stock?.price ?? null,
      isSaving: false,
    };
  }

  hasStockOrPrice(row: EditableSupplierStockRow): boolean {
    const qty = row.supplierStock?.quantityPromised;
    const price = row.supplierStock?.price;
    return (
      (qty !== null && qty !== undefined && qty > 0) ||
      (price !== null && price !== undefined && price > 0)
    );
  }

  onCreatePurchaseOrder(row: EditableSupplierStockRow): void {
    const qty = row.supplierStock?.quantityPromised || 1;
    const price = row.supplierStock?.price;
    const poType = this.isBackorder()
      ? PurchaseOrderType.BACKORDER
      : PurchaseOrderType.GENERAL_PURCHASE;

    this.router.navigate(['/purchase-orders/create'], {
      queryParams: {
        supplier_id: this.supplierId,
        variation_id: row.id,
        shortfall: qty,
        unit_price: price !== null && price !== undefined ? price : undefined,
        po_type: poType,
      },
    });
  }

  onStartRowEdit(row: EditableSupplierStockRow): void {
    const stock = row.supplierStock;
    row.editQuantityPromised = stock?.quantityPromised ?? null;
    row.editPrice = stock?.price ?? null;
    row.isEditing = true;
  }

  onCancelRowEdit(row: EditableSupplierStockRow): void {
    const stock = row.supplierStock;
    row.editQuantityPromised = stock?.quantityPromised ?? null;
    row.editPrice = stock?.price ?? null;
    row.isEditing = false;
  }

  onSaveRow(row: EditableSupplierStockRow): void {
    if (!this.supplierId || !row.id || row.isSaving) return;

    row.isSaving = true;

    const currentStatus =
      row.supplierStock?.status && row.supplierStock.status !== 'NOT_CONTACTED'
        ? row.supplierStock.status
        : (row.editQuantityPromised !== null && row.editQuantityPromised > 0) ||
          (row.editPrice !== null && row.editPrice > 0)
        ? 'RESPONDED'
        : 'NOT_CONTACTED';

    const payload: UpdateSupplierStocksRequestRaw = {
      commitments: [
        {
          supplier_id: this.supplierId,
          status: currentStatus,
          quantity_promised: row.editQuantityPromised,
          price: row.editPrice !== null && row.editPrice !== undefined ? row.editPrice : 0,
        },
      ],
    };

    this.supplierApi
      .saveSupplierStocks(row.id, payload)
      .pipe(
        finalize(() => {
          row.isSaving = false;
          this.cdr.markForCheck();
        }),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: res => {
          const nowIso = res.lastUpdated || new Date().toISOString();
          if (!row.supplierStock) {
            row.supplierStock = {
              id: '',
              status: currentStatus,
              quantityPromised: row.editQuantityPromised,
              price: row.editPrice ?? 0,
              updatedAt: nowIso,
            };
          } else {
            row.supplierStock.status = currentStatus;
            row.supplierStock.quantityPromised = row.editQuantityPromised;
            row.supplierStock.price = row.editPrice ?? 0;
            row.supplierStock.updatedAt = nowIso;
          }

          row.isEditing = false;

          this.messageService.add({
            severity: 'success',
            summary: 'Updated',
            detail: `Stock and price updated for "${row.product?.name || row.name || row.sku}".`,
          });
        },
        error: (err: HttpErrorResponse) => {
          let detail = 'Failed to update stock and price.';
          if (typeof err.error?.message === 'string') {
            detail = err.error.message;
          } else if (typeof err.error === 'string') {
            detail = err.error;
          }
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail,
          });
        },
      });
  }

  onProductsPageChange(event: TableLazyLoadEvent): void {
    const newPageSize = event.rows ?? 10;
    const newFirst = event.first ?? 0;
    this.productsCurrentPage = Math.floor(newFirst / newPageSize);
    this.productsPageSize = newPageSize;
    this.loadProducts();
  }



  onBack(): void {
    this.router.navigate(['/suppliers']);
  }

  onEditSupplier(): void {
    if (this.supplierId) {
      this.router.navigate(['/suppliers', this.supplierId, 'edit']);
    }
  }

  onDeleteSupplier(): void {
    if (!this.supplierId || this.isDeleting) return;

    this.confirmationService.confirm({
      header: 'Delete Supplier',
      message: `Are you sure you want to delete supplier "${this.supplier?.name || 'this supplier'}"? This action cannot be undone.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.deleteSupplier();
      },
    });
  }

  private deleteSupplier(): void {
    this.isDeleting = true;
    this.supplierApi
      .delete(this.supplierId)
      .pipe(
        finalize(() => {
          this.isDeleting = false;
          this.cdr.markForCheck();
        }),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: () => {
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Supplier deleted successfully.',
          });
          this.router.navigate(['/suppliers']);
        },
        error: (err: HttpErrorResponse) => {
          let detail = 'Failed to delete supplier.';
          if (typeof err.error?.message === 'string') {
            detail = err.error.message;
          } else if (typeof err.error === 'string') {
            detail = err.error;
          }
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail,
          });
        },
      });
  }

  isBackorder(): boolean {
    const type = this.supplier?.purchaseType || (this.supplier as unknown as { purchase_type?: string })?.purchase_type;
    return type === PurchaseOrderType.BACKORDER || type === 'Backorder';
  }

  getPurchaseType(supplier: Supplier | null): string {
    if (!supplier) return '';
    return (
      supplier.purchaseType ||
      (supplier as unknown as { purchase_type?: string })?.purchase_type ||
      ''
    );
  }

  getPurchaseTypeSeverity(type: PurchaseOrderType | string | null | undefined): TagSeverity {
    if (type === PurchaseOrderType.BACKORDER || type === 'Backorder') {
      return 'warn';
    }
    if (type === PurchaseOrderType.GENERAL_PURCHASE || type === 'General Purchase') {
      return 'info';
    }
    return 'secondary';
  }

  getPhoneNumber(supplier: Supplier | null): string {
    if (!supplier) return '';
    return (
      supplier.phoneNumber ||
      (supplier as unknown as { phone_number?: string })?.phone_number ||
      ''
    );
  }

  formatCountry(supplier: Supplier | null): string {
    if (!supplier?.address) return 'Philippines';
    return supplier.address.country?.name || 'Philippines';
  }

  formatProvince(supplier: Supplier | null): string {
    if (!supplier?.address?.province) return '-';
    return supplier.address.province;
  }

  formatCity(supplier: Supplier | null): string {
    if (!supplier?.address?.cityMunicipality) return '-';
    return supplier.address.cityMunicipality;
  }

  formatStreetAddress(supplier: Supplier | null): string {
    if (!supplier?.address) return '-';
    return supplier.address.addressLine || supplier.address.street || '-';
  }

  formatDeviation(days: number | undefined | null): string {
    if (days === undefined || days === null) return '-';
    const num = Number(days);
    if (num > 0) return `+${num.toFixed(1)}`;
    if (num < 0) return `${num.toFixed(1)}`;
    return `0.0`;
  }

  formatDeviationUnit(days: number | undefined | null): string {
    if (days === undefined || days === null) return '';
    const num = Number(days);
    return Math.abs(num) === 1 ? 'Day' : 'Days';
  }

  formatDelay(days: number | undefined | null): string {
    if (days === undefined || days === null) return '-';
    const num = Number(days);
    if (num > 0) return `+${num.toFixed(1)}d`;
    return `${num.toFixed(1)}d`;
  }

  getStatusTagClass(status?: string | null): string {
    switch (status) {
      case 'RESPONDED':
        return 'status-tag-responded';
      case 'CONTACTED':
        return 'status-tag-contacted';
      case 'NOT_CONTACTED':
      default:
        return 'status-tag-not-contacted';
    }
  }

  getStockStatusSeverity(status?: string | null): TagSeverity {
    switch (status) {
      case 'RESPONDED':
        return 'success';
      case 'CONTACTED':
        return 'warn';
      case 'NOT_CONTACTED':
      default:
        return 'secondary';
    }
  }

  getStockStatusLabel(status?: string | null): string {
    switch (status) {
      case 'CONTACTED':
        return 'Contacted';
      case 'RESPONDED':
        return 'Active';
      case 'NOT_CONTACTED':
        return 'No Record';
      default:
        return status ? status.replace(/_/g, ' ') : 'Not Contacted';
    }
  }

  getStatusDotClass(status?: string | null): string {
    switch (status) {
      case 'RESPONDED':
        return 'dot-responded';
      case 'CONTACTED':
        return 'dot-contacted';
      case 'NOT_CONTACTED':
      default:
        return 'dot-not-contacted';
    }
  }

  getRowMenuItems(row: EditableSupplierStockRow): MenuItem[] {
    const items: MenuItem[] = [];

    if (this.hasStockOrPrice(row)) {
      items.push({
        label: 'Create Purchase Order',
        icon: 'pi pi-shopping-cart',
        command: () => this.onCreatePurchaseOrder(row),
      });
    }

    items.push({
      label: 'Edit',
      icon: 'pi pi-pencil',
      command: () => this.onStartRowEdit(row),
    });

    return items;
  }

  // ── Credit adjustment ──────────────────────────────────────────

  get canSubmitAddCredit(): boolean {
    return !this.isAdjustingCredit && !!this.creditAdjustAmount && this.creditAdjustAmount > 0;
  }

  get canSubmitDeductCredit(): boolean {
    const maxCredit = Number(this.supplier?.credit ?? 0);
    return (
      !this.isAdjustingCredit &&
      !!this.creditAdjustAmount &&
      this.creditAdjustAmount > 0 &&
      this.creditAdjustAmount <= maxCredit
    );
  }

  get isDeductOverLimit(): boolean {
    const maxCredit = Number(this.supplier?.credit ?? 0);
    return !!this.creditAdjustAmount && this.creditAdjustAmount > maxCredit;
  }

  openAddCredit(): void {
    this.creditAdjustAmount = null;
    this.showAddCreditDialog = true;
  }

  openDeductCredit(): void {
    this.creditAdjustAmount = null;
    this.showDeductCreditDialog = true;
  }

  submitCreditAdjust(sign: 1 | -1): void {
    const amount = Number(this.creditAdjustAmount);
    if (!this.supplierId || !amount || amount <= 0 || this.isAdjustingCredit) return;

    const currentCredit = Number(this.supplier?.credit ?? 0);
    if (sign === -1 && amount > currentCredit) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Invalid Amount',
        detail: `Cannot deduct more than the current credit balance (₱${currentCredit.toFixed(2)}).`,
      });
      return;
    }

    this.isAdjustingCredit = true;

    this.supplierApi
      .adjustCredit(this.supplierId, sign * amount)
      .pipe(
        finalize(() => {
          this.isAdjustingCredit = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: (res: Supplier | { data: Supplier }) => {
          const updated: Supplier = 'data' in res && res.data ? res.data : (res as Supplier);
          const newCredit = Number(updated?.credit ?? 0);

          if (this.supplier) {
            this.supplier = {
              ...this.supplier,
              credit: newCredit,
            };
          }

          this.showAddCreditDialog = false;
          this.showDeductCreditDialog = false;
          this.creditAdjustAmount = null;

          this.messageService.add({
            severity: 'success',
            summary: sign === 1 ? 'Credit Added' : 'Credit Deducted',
            detail: `Supplier credit updated to ₱${newCredit.toFixed(2)}.`,
          });
          this.cdr.markForCheck();
        },
        error: (err: HttpErrorResponse) => {
          const detail =
            typeof err.error?.message === 'string'
              ? err.error.message
              : typeof err.error === 'string'
                ? err.error
                : 'Failed to adjust supplier credit.';
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail,
          });
          this.cdr.markForCheck();
        },
      });
  }

  // ── Undelivered items ──────────────────────────────────────────

  loadUndeliveredItems(): void {
    if (!this.supplierId) return;
    this.isLoadingUndelivered = true;
    this.cdr.markForCheck();

    this.supplierApi
      .getUndeliveredItems({
        supplier_id: this.supplierId,
        query: this.undeliveredQuery || undefined,
        page: this.undeliveredPage,
        page_size: this.undeliveredPageSize,
      })
      .pipe(finalize(() => { this.isLoadingUndelivered = false; this.cdr.markForCheck(); }))
      .subscribe({
        next: res => {
          this.undeliveredItems = res.data;
          this.undeliveredMeta = res.meta;
        },
        error: () => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to load item balances.',
          });
        },
      });
  }

  onUndeliveredQueryChange(): void {
    this.undeliveredSearchSubject.next();
  }

  openAddUndelivered(): void {
    this.undeliveredDialogMode = 'add';
    this.undeliveredEditRow = null;
    this.selectedVariationId = null;
    this.selectedVariationLabel = '';
    this.selectedVariationSku = '';
    this.undeliveredAdjustAmount = 0;
    this.undeliveredDirection = 'add';
    this.showUndeliveredDialog = true;
  }

  openEditUndelivered(row: UndeliveredPurchaseOrderItem): void {
    this.undeliveredDialogMode = 'edit';
    this.undeliveredEditRow = row;
    this.selectedVariationId = row.variationId;
    this.selectedVariationLabel = row.variation
      ? `${row.variation.product?.name ? row.variation.product.name + ' · ' : ''}${row.variation.name}`
      : `Variation #${row.variationId}`;
    this.selectedVariationSku = row.variation?.sku ?? '';
    this.undeliveredAdjustAmount = Math.abs(row.quantity);
    this.undeliveredDirection = row.quantity >= 0 ? 'add' : 'decrease';
    this.showUndeliveredDialog = true;
  }

  onVariationSelected(variation: SelectedVariation): void {
    this.selectedVariationId = variation.variationId;
    this.selectedVariationLabel = `${variation.productName ? variation.productName + ' · ' : ''}${variation.name}`;
    this.selectedVariationSku = variation.sku ?? '';
    this.showSelectVariationModal = false;
  }

  setUndeliveredDirection(dir: 'add' | 'decrease'): void {
    this.undeliveredDirection = dir;
  }

  settleToZero(): void {
    this.undeliveredAdjustAmount = 0;
  }

  getImpactIcon(): string {
    if (this.undeliveredAdjustAmount === 0) return 'pi pi-check-circle impactIcon settled';
    return this.undeliveredDirection === 'add'
      ? 'pi pi-arrow-down-left impactIcon shortfall'
      : 'pi pi-arrow-up-right impactIcon surplus';
  }

  getImpactTitle(): string {
    if (this.undeliveredAdjustAmount === 0) return 'Mark as Settled (0)';
    return this.undeliveredDirection === 'add' ? 'Shortage (Supplier Owes)' : 'Surplus (Over-delivered)';
  }

  getImpactDetail(): string {
    const qty = this.undeliveredAdjustAmount;
    if (this.undeliveredDialogMode === 'add') {
      if (qty <= 0) return 'Enter quantity above to record discrepancy.';
      return this.undeliveredDirection === 'add'
        ? `Supplier will be recorded as owing ${qty} units.`
        : `${qty} extra units received will be recorded as surplus.`;
    }

    // Edit mode
    const currentQty = this.undeliveredEditRow ? this.undeliveredEditRow.quantity : 0;
    const currentStatus =
      currentQty > 0
        ? `${currentQty} owed`
        : currentQty < 0
          ? `${Math.abs(currentQty)} surplus`
          : ' all settled';

    if (qty === 0) {
      return `Item balance will be cleared from ${currentStatus} to 0 settled.`;
    }

    const newStatus = this.undeliveredDirection === 'add' ? `${qty} owed` : `${qty} surplus`;
    const targetQty = this.undeliveredDirection === 'add' ? qty : -qty;
    const diff = targetQty - currentQty;

    if (diff === 0) {
      return `Balance remains unchanged at ${newStatus}.`;
    }

    const changeText = diff > 0 ? `+${diff} units` : `${diff} units`;
    return `Balance will update from ${currentStatus} to ${newStatus} (${changeText}).`;
  }

  submitUndeliveredAdjust(): void {
    if (!this.supplierId || !this.selectedVariationId) return;

    if (this.undeliveredDialogMode === 'add') {
      if (this.undeliveredAdjustAmount <= 0) return;
      this.isSubmittingUndelivered = true;

      const payload = {
        supplier_id: this.supplierId,
        variation_id: this.selectedVariationId,
        amount: this.undeliveredAdjustAmount,
      };

      const call$ =
        this.undeliveredDirection === 'add'
          ? this.supplierApi.addUndeliveredItem(payload)
          : this.supplierApi.decreaseUndeliveredItem(payload);

      call$
        .pipe(
          finalize(() => {
            this.isSubmittingUndelivered = false;
            this.cdr.markForCheck();
          })
        )
        .subscribe({
          next: () => {
            this.showUndeliveredDialog = false;
            this.messageService.add({
              severity: 'success',
              summary: 'Recorded',
              detail: 'Item balance recorded successfully.',
            });
            this.loadUndeliveredItems();
            this.cdr.markForCheck();
          },
          error: (err: HttpErrorResponse) => {
            const detail =
              typeof err.error?.message === 'string'
                ? err.error.message
                : 'Failed to record item balance.';
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail,
            });
            this.cdr.markForCheck();
          },
        });
    } else {
      // Edit mode: target new balance
      const currentQty = this.undeliveredEditRow ? this.undeliveredEditRow.quantity : 0;
      const targetQty =
        this.undeliveredAdjustAmount === 0
          ? 0
          : this.undeliveredDirection === 'add'
            ? this.undeliveredAdjustAmount
            : -this.undeliveredAdjustAmount;

      const delta = targetQty - currentQty;

      if (delta === 0) {
        this.showUndeliveredDialog = false;
        return;
      }

      this.isSubmittingUndelivered = true;
      const payload = {
        supplier_id: this.supplierId,
        variation_id: this.selectedVariationId,
        amount: Math.abs(delta),
      };

      const call$ =
        delta > 0
          ? this.supplierApi.addUndeliveredItem(payload)
          : this.supplierApi.decreaseUndeliveredItem(payload);

      call$
        .pipe(
          finalize(() => {
            this.isSubmittingUndelivered = false;
            this.cdr.markForCheck();
          })
        )
        .subscribe({
          next: () => {
            this.showUndeliveredDialog = false;
            this.messageService.add({
              severity: 'success',
              summary: 'Updated',
              detail:
                targetQty === 0
                  ? 'Item balance marked as settled.'
                  : 'Item balance updated successfully.',
            });
            this.loadUndeliveredItems();
            this.cdr.markForCheck();
          },
          error: (err: HttpErrorResponse) => {
            const detail =
              typeof err.error?.message === 'string'
                ? err.error.message
                : 'Failed to update item balance.';
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail,
            });
            this.cdr.markForCheck();
          },
        });
    }
  }

  get undeliveredTotalPages(): number {
    return Math.ceil((this.undeliveredMeta?.total ?? 0) / this.undeliveredPageSize) || 1;
  }
}
