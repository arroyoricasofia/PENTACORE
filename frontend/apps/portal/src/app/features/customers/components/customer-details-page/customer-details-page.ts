import { Title } from '@angular/platform-browser';
import {
  ChangeDetectorRef,
  Component,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageModule } from 'primeng/message';
import { ButtonModule } from 'primeng/button';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { TextareaModule } from 'primeng/textarea';
import { ToastModule } from 'primeng/toast';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { PopoverModule } from 'primeng/popover';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService, MessageService } from 'primeng/api';
import { CustomersApiService } from '../../services/customers-api';
import { CustomerOrdersApiService } from '../../../orders/services/customer-orders-api';
import { CustomerDiscountsApiService } from '../../services/customer-discounts-api';
import { CustomerNotesApiService } from '../../services/customer-notes-api';
import { CustomerProductDiscountsApiService } from '../../services/customer-product-discounts-api';
import { CategoriesApiService } from '../../../categories/services/categories-api';
import {
  CustomerOrder,
  CustomerOrderStatus,
  CustomerSocial,
  SocialPlatform,
  User,
  UserType,
  PermissionAction,
  Category,
  SubCategory,
  CustomerProductDiscountIndexRow,
  CustomerProductDiscountStatus,
} from '@pentacore/models';
import {
  CustomerProductDiscountIndexRequestRaw,
  CustomerProductDiscountCreateRequestRaw,
  CustomerProductDiscountUpdateRequestRaw,
} from '@pentacore/validators';
import { AuthService } from '../../../../core/services/auth-service';
import { AuthApiService } from '../../../auth/services/auth-api';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import { Subject, Subscription, finalize, takeUntil } from 'rxjs';
import { debounceTime } from 'rxjs/operators';

export interface MappedCustomerOrder {
  id: string;
  trackingId: string;
  orderDate: string;
  total: number;
  status: string;
}

export interface MappedCustomerDetail {
  id: string;
  name: string;
  type: string;
  companyName: string;
  email: string | null;
  contactNo: string | null;
  lastOnline: string;
  isInactive: boolean;
  inactivityReason: string | null;
  lastOrderAt: string;
  registeredAt: string;
  facebook: string;
  linkedin: string;
  website: string;
  discount: number;
  note: string;
  noteUpdatedBy: string | null;
  noteUpdatedAt: string | null;
  noteAuthorName: string | null;
  walletBalance: number;
  isTwoFactorEnabled?: boolean;
  orders?: MappedCustomerOrder[];
}

export interface EditableCustomerProductDiscountRow extends CustomerProductDiscountIndexRow {
  isEditing?: boolean;
  editPrice?: number | null;
  isSaving?: boolean;
  isApproving?: boolean;
  isRejecting?: boolean;
  isDeleting?: boolean;
}

@Component({
  selector: 'app-customer-details-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DatePipe,
    DecimalPipe,
    CurrencyPipe,
    ButtonModule,
    TableModule,
    MessageModule,
    InputTextModule,
    InputNumberModule,
    TextareaModule,
    ToastModule,
    SelectModule,
    TagModule,
    TooltipModule,
    PopoverModule,
    ConfirmDialogModule,
  ],
  providers: [DatePipe, MessageService, ConfirmationService],
  templateUrl: './customer-details-page.html',
  styleUrl: './customer-details-page.scss',
})
export class CustomerDetailsPage implements OnInit, OnDestroy {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private customersApi = inject(CustomersApiService);
  private ordersApi = inject(CustomerOrdersApiService);
  private discountsApi = inject(CustomerDiscountsApiService);
  private notesApi = inject(CustomerNotesApiService);
  private productDiscountsApi = inject(CustomerProductDiscountsApiService);
  private categoriesApi = inject(CategoriesApiService);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);
  private datePipe = inject(DatePipe);
  private cdr = inject(ChangeDetectorRef);
  protected authService = inject(AuthService);
  private authApi = inject(AuthApiService);

  readonly PermissionAction = PermissionAction;
  readonly CustomerProductDiscountStatus = CustomerProductDiscountStatus;

  private destroy$ = new Subject<void>();

  loading = signal(true);
  customerId: string | null = null;
  customer = signal<MappedCustomerDetail | null>(null);
  errorMessage = signal<string | null>(null);
  pendingDiscountsCount = signal<number>(0);
  removingTwoFactor = signal(false);

  // Edit states
  discountInput = signal<number>(0);
  savingDiscount = signal(false);
  noteInput = signal<string>('');
  savingNote = signal(false);

  // Product Discounts Table State
  productDiscounts: EditableCustomerProductDiscountRow[] = [];
  isLoadingProductDiscounts = false;
  productDiscountsTotalRecords = 0;
  productDiscountsPageSize = 10;
  productDiscountsCurrentPage = 0;
  private latestProductDiscountsRequestId = 0;

  // Orders Table State
  orders: MappedCustomerOrder[] = [];
  isLoadingOrders = false;
  ordersTotalRecords = 0;
  ordersPageSize = 10;
  ordersCurrentPage = 0;
  private latestOrdersRequestId = 0;

  activeActionRow: EditableCustomerProductDiscountRow | null = null;

  categories: Category[] = [];
  subCategories: SubCategory[] = [];
  isLoadingSubCategories = false;

  selectedCategoryId: number | null = null;
  selectedSubCategoryId: number | null = null;
  selectedStatus: CustomerProductDiscountIndexRequestRaw['status'] | null = null;

  readonly statusFilterOptions: {
    label: string;
    value: CustomerProductDiscountIndexRequestRaw['status'] | null;
  }[] = [
    { label: 'All Statuses', value: null },
    { label: 'Active', value: 'APPROVED' },
    { label: 'Pending Approval', value: 'PENDING' },
    { label: 'Pending Adjustment', value: 'PENDING_ADJUSTMENT' },
    { label: 'No Discount', value: 'NO_RECORD' },
  ];

  productsSearchQuery = '';
  private searchSubject = new Subject<void>();
  private searchSub?: Subscription;

  ngOnInit() {
    this.titleService.setTitle(`Customer Details | ${this.brandThemeService.companyName()}`);
    this.customerId =
      this.route.snapshot.paramMap.get('customer_id') ??
      this.route.snapshot.paramMap.get('id');

    if (this.customerId) {
      this.fetchData(this.customerId);
      this.loadCategories();
      this.loadProductDiscounts();
    } else {
      this.errorMessage.set('Customer ID is missing from route.');
      this.loading.set(false);
    }

    this.searchSub = this.searchSubject
      .pipe(debounceTime(300), takeUntil(this.destroy$))
      .subscribe(() => {
        this.productDiscountsCurrentPage = 0;
        this.loadProductDiscounts();
      });
  }

  ngOnDestroy(): void {
    this.searchSub?.unsubscribe();
    this.destroy$.next();
    this.destroy$.complete();
  }

  fetchData(id: string) {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.customersApi
      .get(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: { data: User } | User) => {
          const user = 'data' in res ? res.data : res;

          const profile = user.customerProfile;
          const discountVal = profile?.discount ?? 0;
          const noteVal = profile?.note ?? '';

          this.discountInput.set(discountVal);
          this.noteInput.set(noteVal);

          const initialPendingCount = (user.customerProductDiscounts || []).filter(
            d =>
              d.status === CustomerProductDiscountStatus.PENDING ||
              d.status === CustomerProductDiscountStatus.PENDING_ADJUSTMENT
          ).length;
          this.pendingDiscountsCount.set(initialPendingCount);

          this.customer.set({
            id: user.id || '',
            name: user.name || `${user.firstName} ${user.lastName}`,
            type: user.userType === UserType.CUSTOMER ? 'Registered' : 'Guest',
            companyName: profile?.companyName || 'N/A',
            email: user.email || null,
            contactNo: user.contactNo || null,
            lastOnline: user.lastLoginAt
              ? this.datePipe.transform(user.lastLoginAt, 'MMMM d, y h:mm a') || 'Never'
              : 'Never',
            isInactive: user.isInactive ?? false,
            inactivityReason: user.inactivityReason ?? null,
            registeredAt: user.createdAt
              ? this.datePipe.transform(user.createdAt, 'MMMM d, y h:mm a') || 'N/A'
              : 'N/A',
            lastOrderAt: user.lastOrderAt
              ? this.datePipe.transform(user.lastOrderAt, 'MMMM d, y h:mm a') || 'Never'
              : 'Never',
            facebook:
              user.customerSocials?.find(
                (s: CustomerSocial) => s.platform === SocialPlatform.FACEBOOK
              )?.url || 'N/A',
            linkedin:
              user.customerSocials?.find(
                (s: CustomerSocial) => s.platform === SocialPlatform.LINKEDIN
              )?.url || 'N/A',
            website:
              user.customerSocials?.find((s: CustomerSocial) => s.platform === SocialPlatform.WEBSITE)
                ?.url || 'N/A',
            discount: discountVal,
            note: noteVal,
            noteUpdatedBy: profile?.noteUpdatedBy || null,
            noteUpdatedAt: profile?.noteUpdatedAt
              ? this.datePipe.transform(profile.noteUpdatedAt, 'MMMM d, y h:mm a')
              : null,
            noteAuthorName: profile?.noteAuthor
              ? `${profile.noteAuthor.firstName || ''} ${profile.noteAuthor.lastName || ''}`.trim() ||
                profile.noteAuthor.email
              : null,
            walletBalance: Number(profile?.walletBalance || 0),
            isTwoFactorEnabled: user.isTwoFactorEnabled ?? false,
          });
          this.loading.set(false);
          this.loadOrders();
        },
        error: err => {
          console.error('Failed to load customer details', err);
          this.errorMessage.set(
            err.error?.message || err.message || 'Failed to load customer details. Please try again.'
          );
          this.loading.set(false);
        },
      });
  }

  onOrdersPageChange(event: TableLazyLoadEvent): void {
    const rows = event.rows ?? this.ordersPageSize;
    const first = event.first ?? 0;
    this.ordersPageSize = rows;
    this.ordersCurrentPage = Math.floor(first / rows);
    this.loadOrders();
  }

  loadOrders(): void {
    if (!this.customerId) return;

    const requestId = ++this.latestOrdersRequestId;
    this.isLoadingOrders = true;
    this.cdr.detectChanges();

    this.ordersApi
      .getAll({
        userId: this.customerId,
        page: this.ordersCurrentPage + 1,
      })
      .pipe(
        finalize(() => {
          if (requestId !== this.latestOrdersRequestId) return;
          this.isLoadingOrders = false;
          this.cdr.detectChanges();
        }),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: response => {
          if (requestId !== this.latestOrdersRequestId) return;
          const orderList = Array.isArray(response)
            ? response
            : 'data' in response && Array.isArray(response.data)
              ? response.data
              : [];
          this.orders = orderList.map((o: CustomerOrder) => ({
            id: o.id,
            trackingId: o.trackingId || o.id,
            orderDate: this.datePipe.transform(o.createdAt, 'MMMM d, y') || '',
            total: parseFloat(o.totalAmount || '0'),
            status: o.statusHistory?.[0]?.status || (o as unknown as { status?: string }).status || 'Unknown',
          }));
          this.ordersTotalRecords = response.meta?.total ?? this.orders.length;
          this.cdr.detectChanges();
        },
        error: (err: HttpErrorResponse) => {
          if (requestId !== this.latestOrdersRequestId) return;
          console.error('Failed to load customer orders', err);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err.error?.message || 'Failed to load customer orders.',
          });
        },
      });
  }

  getOrderStatusLabel(status: string | null | undefined): string {
    if (!status) return 'Unknown';
    const s = status.toLowerCase().trim();
    if (s === CustomerOrderStatus.PAYMENT_RESUBMISSION || s === 'payment resubmission') {
      return 'Payment Resubmission';
    }
    if (s === CustomerOrderStatus.PENDING_PAYMENT || s === 'pending payment') {
      return 'Pending Payment';
    }
    if (s === CustomerOrderStatus.IN_TRANSIT || s === 'in transit') {
      return 'In Transit';
    }
    if (s === CustomerOrderStatus.FAILED_TRANSIT || s === 'failed transit') {
      return 'Failed Transit';
    }
    if (s === CustomerOrderStatus.FOR_PICKUP || s === 'for pickup') {
      return 'For Pickup';
    }
    if (s === CustomerOrderStatus.FOR_DELIVERY || s === 'for delivery') {
      return 'For Delivery';
    }
    if (s === CustomerOrderStatus.PARTIALLY_RETURNED || s === 'partially returned') {
      return 'Partially Returned';
    }
    if (s === CustomerOrderStatus.FOR_RETURN || s === 'for return') {
      return 'For Return';
    }
    if (s === CustomerOrderStatus.CANCEL_REQUESTED || s === 'cancel requested') {
      return 'Cancel Requested';
    }
    if (s === CustomerOrderStatus.PARTIALLY_COMPLETED || s === 'partially completed') {
      return 'Partially Completed';
    }
    if (s === CustomerOrderStatus.AWAITING_STOCK || s === 'awaiting stock') {
      return 'Awaiting Stock';
    }
    if (s === CustomerOrderStatus.PARTIALLY_READY_FOR_PICKUP || s === 'partially ready for pickup') {
      return 'Partially Ready for Pickup';
    }
    if (s === CustomerOrderStatus.PARTIALLY_READY_FOR_DELIVERY || s === 'partially ready for delivery') {
      return 'Partially Ready for Delivery';
    }
    if (s === CustomerOrderStatus.COMPLETED || s === 'completed') {
      return 'Completed';
    }
    if (s === CustomerOrderStatus.DELIVERED || s === 'delivered') {
      return 'Delivered';
    }
    if (s === CustomerOrderStatus.PENDING || s === 'pending') {
      return 'Pending';
    }
    if (s === CustomerOrderStatus.CANCELLED || s === 'cancelled') {
      return 'Cancelled';
    }
    if (s === CustomerOrderStatus.RETURNED || s === 'returned') {
      return 'Returned';
    }
    return status
      .replace(/_/g, ' ')
      .replace(/\b\w/g, c => c.toUpperCase());
  }

  getOrderStatusClass(status: string | null | undefined): string {
    if (!status) return 'order-status-default';
    const s = status.toLowerCase().trim();
    switch (s) {
      case CustomerOrderStatus.COMPLETED:
      case 'completed':
        return 'order-status-completed';
      case CustomerOrderStatus.DELIVERED:
      case 'delivered':
        return 'order-status-delivered';
      case CustomerOrderStatus.IN_TRANSIT:
      case 'in transit':
      case CustomerOrderStatus.FOR_DELIVERY:
      case 'for delivery':
      case CustomerOrderStatus.PARTIALLY_READY_FOR_DELIVERY:
      case 'partially ready for delivery':
        return 'order-status-transit';
      case CustomerOrderStatus.FOR_PICKUP:
      case 'for pickup':
      case CustomerOrderStatus.PARTIALLY_READY_FOR_PICKUP:
      case 'partially ready for pickup':
        return 'order-status-pickup';
      case CustomerOrderStatus.PENDING:
      case 'pending':
      case CustomerOrderStatus.PENDING_PAYMENT:
      case 'pending payment':
      case 'payment under review':
        return 'order-status-pending';
      case CustomerOrderStatus.PAYMENT_RESUBMISSION:
      case 'payment resubmission':
      case CustomerOrderStatus.AWAITING_STOCK:
      case 'awaiting stock':
        return 'order-status-resubmission';
      case CustomerOrderStatus.CANCEL_REQUESTED:
      case 'cancel requested':
      case CustomerOrderStatus.FOR_RETURN:
      case 'for return':
        return 'order-status-warning';
      case CustomerOrderStatus.CANCELLED:
      case 'cancelled':
      case CustomerOrderStatus.FAILED_TRANSIT:
      case 'failed transit':
      case CustomerOrderStatus.RETURNED:
      case 'returned':
      case CustomerOrderStatus.PARTIALLY_RETURNED:
      case 'partially returned':
        return 'order-status-danger';
      case CustomerOrderStatus.PARTIALLY_COMPLETED:
      case 'partially completed':
        return 'order-status-partial';
      default:
        return 'order-status-default';
    }
  }

  getOrderStatusIcon(status: string | null | undefined): string {
    if (!status) return 'pi pi-info-circle';
    const s = status.toLowerCase().trim();
    switch (s) {
      case CustomerOrderStatus.COMPLETED:
      case 'completed':
        return 'pi pi-check-circle';
      case CustomerOrderStatus.DELIVERED:
      case 'delivered':
        return 'pi pi-box';
      case CustomerOrderStatus.IN_TRANSIT:
      case 'in transit':
      case CustomerOrderStatus.FOR_DELIVERY:
      case 'for delivery':
        return 'pi pi-truck';
      case CustomerOrderStatus.FOR_PICKUP:
      case 'for pickup':
        return 'pi pi-building';
      case CustomerOrderStatus.PENDING:
      case 'pending':
      case CustomerOrderStatus.PENDING_PAYMENT:
      case 'pending payment':
        return 'pi pi-clock';
      case CustomerOrderStatus.PAYMENT_RESUBMISSION:
      case 'payment resubmission':
        return 'pi pi-exclamation-circle';
      case CustomerOrderStatus.CANCELLED:
      case 'cancelled':
        return 'pi pi-times-circle';
      case CustomerOrderStatus.CANCEL_REQUESTED:
      case 'cancel requested':
        return 'pi pi-question-circle';
      case CustomerOrderStatus.RETURNED:
      case 'returned':
      case CustomerOrderStatus.PARTIALLY_RETURNED:
      case 'partially returned':
      case CustomerOrderStatus.FOR_RETURN:
      case 'for return':
        return 'pi pi-replay';
      case CustomerOrderStatus.FAILED_TRANSIT:
      case 'failed transit':
        return 'pi pi-times';
      default:
        return 'pi pi-circle-fill';
    }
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
        error: () => {
          /* non-critical */
        },
      });
  }

  onCategoryChange(categoryId: number | null): void {
    this.selectedCategoryId = categoryId;
    this.selectedSubCategoryId = null;
    this.subCategories = [];
    this.productDiscountsCurrentPage = 0;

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
          error: () => {
            /* non-critical */
          },
        });
    }

    this.loadProductDiscounts();
  }

  onSubCategoryChange(subCategoryId: number | null): void {
    this.selectedSubCategoryId = subCategoryId;
    this.productDiscountsCurrentPage = 0;
    this.loadProductDiscounts();
  }

  onStatusFilterChange(): void {
    this.productDiscountsCurrentPage = 0;
    this.loadProductDiscounts();
  }

  clearProductFilters(): void {
    this.selectedCategoryId = null;
    this.selectedSubCategoryId = null;
    this.selectedStatus = null;
    this.subCategories = [];
    this.productsSearchQuery = '';
    this.productDiscountsCurrentPage = 0;
    this.loadProductDiscounts();
  }

  get hasActiveProductFilters(): boolean {
    return (
      this.selectedCategoryId !== null ||
      this.selectedSubCategoryId !== null ||
      this.selectedStatus !== null ||
      !!this.productsSearchQuery.trim()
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
    this.productDiscountsCurrentPage = 0;
    this.loadProductDiscounts();
  }

  onProductsPageChange(event: TableLazyLoadEvent): void {
    const rows = event.rows ?? this.productDiscountsPageSize;
    const first = event.first ?? 0;
    this.productDiscountsPageSize = rows;
    this.productDiscountsCurrentPage = Math.floor(first / rows);
    this.loadProductDiscounts();
  }

  loadProductDiscounts(): void {
    if (!this.customerId) return;

    const requestId = ++this.latestProductDiscountsRequestId;
    this.isLoadingProductDiscounts = true;
    this.cdr.detectChanges();

    const params: Partial<CustomerProductDiscountIndexRequestRaw> = {
      page: this.productDiscountsCurrentPage + 1,
      page_size: this.productDiscountsPageSize,
      query: this.productsSearchQuery.trim() || undefined,
      category: this.selectedCategoryId ?? undefined,
      sub_category: this.selectedSubCategoryId ?? undefined,
      status: this.selectedStatus ?? 'ALL',
    };

    this.productDiscountsApi
      .getDiscounts(this.customerId, params)
      .pipe(
        finalize(() => {
          if (requestId !== this.latestProductDiscountsRequestId) return;
          this.isLoadingProductDiscounts = false;
          this.cdr.detectChanges();
        }),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: response => {
          if (requestId !== this.latestProductDiscountsRequestId) return;
          this.productDiscounts = (response.discounts ?? []).map(r => this.toEditableRow(r));
          this.productDiscountsTotalRecords = response.meta?.total ?? 0;
          this.cdr.detectChanges();
        },
        error: (err: HttpErrorResponse) => {
          if (requestId !== this.latestProductDiscountsRequestId) return;
          console.error('Failed to load customer product discounts', err);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err.error?.message || 'Failed to load customer product discounts.',
          });
        },
      });
  }

  private toEditableRow(row: CustomerProductDiscountIndexRow): EditableCustomerProductDiscountRow {
    const discount = row.customerProductDiscount;
    const currentPrice = discount?.adjustedPrice ?? discount?.price ?? row.defaultPrice;
    return {
      ...row,
      isEditing: false,
      editPrice: currentPrice,
      isSaving: false,
      isApproving: false,
      isRejecting: false,
      isDeleting: false,
    };
  }

  onStartRowEdit(row: EditableCustomerProductDiscountRow): void {
    const discount = row.customerProductDiscount;
    const editPrice = discount?.adjustedPrice ?? discount?.price ?? row.defaultPrice;
    this.productDiscounts = this.productDiscounts.map(item =>
      item.id === row.id
        ? {
            ...item,
            isEditing: true,
            isSaving: false,
            editPrice,
          }
        : item
    );
    this.cdr.detectChanges();
  }

  onCancelRowEdit(row: EditableCustomerProductDiscountRow): void {
    const discount = row.customerProductDiscount;
    const editPrice = discount?.adjustedPrice ?? discount?.price ?? row.defaultPrice;
    this.productDiscounts = this.productDiscounts.map(item =>
      item.id === row.id
        ? {
            ...item,
            isEditing: false,
            isSaving: false,
            editPrice,
          }
        : item
    );
    this.cdr.detectChanges();
  }

  onSaveRow(row: EditableCustomerProductDiscountRow): void {
    if (!this.customerId || !row.id || row.isSaving) return;

    if (row.editPrice === null || row.editPrice === undefined || row.editPrice < 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Invalid Price',
        detail: 'Price must be a valid non-negative number.',
      });
      return;
    }

    if (row.editPrice >= row.defaultPrice) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Invalid Price',
        detail: 'Special price must be lower than the default price.',
      });
      return;
    }

    const existingPrice = this.getExistingDiscountPrice(row);
    if (existingPrice !== null && this.isSamePrice(row.editPrice, existingPrice)) {
      this.messageService.add({
        severity: 'warn',
        summary: 'No Changes',
        detail: 'Enter a price different from the existing special price.',
      });
      return;
    }

    const priceValue = row.editPrice;

    this.productDiscounts = this.productDiscounts.map(item =>
      item.id === row.id ? { ...item, isSaving: true } : item
    );
    this.cdr.detectChanges();

    if (!row.customerProductDiscount) {
      // Create new discount
      const payload: CustomerProductDiscountCreateRequestRaw = {
        variationId: row.id,
        price: priceValue,
      };

      this.productDiscountsApi
        .create(this.customerId, payload)
        .pipe(
          finalize(() => {
            this.productDiscounts = this.productDiscounts.map(item =>
              item.id === row.id ? { ...item, isSaving: false } : item
            );
            this.cdr.detectChanges();
          }),
          takeUntil(this.destroy$)
        )
        .subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Discount Submitted',
              detail: 'New product discount submitted for approval.',
            });
            this.pendingDiscountsCount.update(c => c + 1);
            this.loadProductDiscounts();
          },
          error: (err: HttpErrorResponse) => {
            console.error('Failed to create product discount', err);
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err.error?.message || 'Failed to submit product discount.',
            });
          },
        });
    } else {
      // Update existing discount
      const payload: CustomerProductDiscountUpdateRequestRaw = {
        price: priceValue,
      };

      this.productDiscountsApi
        .update(this.customerId, row.id, payload)
        .pipe(
          finalize(() => {
            this.productDiscounts = this.productDiscounts.map(item =>
              item.id === row.id ? { ...item, isSaving: false } : item
            );
            this.cdr.detectChanges();
          }),
          takeUntil(this.destroy$)
        )
        .subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Adjustment Submitted',
              detail: 'Price adjustment submitted for approval.',
            });
            this.pendingDiscountsCount.update(c => c + 1);
            this.loadProductDiscounts();
          },
          error: (err: HttpErrorResponse) => {
            console.error('Failed to update product discount', err);
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err.error?.message || 'Failed to update product discount.',
            });
          },
        });
    }
  }

  onApproveDiscount(row: EditableCustomerProductDiscountRow): void {
    if (!this.authService.hasPermission(PermissionAction.CUSTOMER_DISCOUNT_APPROVE)) {
      this.messageService.add({
        severity: 'error',
        summary: 'Permission Denied',
        detail: 'You do not have permission to approve discounts.',
      });
      return;
    }

    if (!this.customerId || !row.id || row.isApproving) return;

    this.productDiscounts = this.productDiscounts.map(item =>
      item.id === row.id ? { ...item, isApproving: true } : item
    );
    this.cdr.detectChanges();

    this.productDiscountsApi
      .approve(this.customerId, row.id)
      .pipe(
        finalize(() => {
          this.productDiscounts = this.productDiscounts.map(item =>
            item.id === row.id ? { ...item, isApproving: false } : item
          );
          this.cdr.detectChanges();
        }),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: () => {
          this.messageService.add({
            severity: 'success',
            summary: 'Discount Approved',
            detail: 'Special price discount has been approved.',
          });
          this.pendingDiscountsCount.update(c => Math.max(0, c - 1));
          this.loadProductDiscounts();
        },
        error: (err: HttpErrorResponse) => {
          console.error('Failed to approve discount', err);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err.error?.message || 'Failed to approve discount.',
          });
        },
      });
  }

  onRejectDiscount(row: EditableCustomerProductDiscountRow): void {
    if (!this.authService.hasPermission(PermissionAction.CUSTOMER_DISCOUNT_APPROVE)) {
      this.messageService.add({
        severity: 'error',
        summary: 'Permission Denied',
        detail: 'You do not have permission to reject discounts.',
      });
      return;
    }

    if (!this.customerId || !row.id || row.isRejecting) return;

    this.productDiscounts = this.productDiscounts.map(item =>
      item.id === row.id ? { ...item, isRejecting: true } : item
    );
    this.cdr.detectChanges();

    this.productDiscountsApi
      .reject(this.customerId, row.id)
      .pipe(
        finalize(() => {
          this.productDiscounts = this.productDiscounts.map(item =>
            item.id === row.id ? { ...item, isRejecting: false } : item
          );
          this.cdr.detectChanges();
        }),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: () => {
          this.messageService.add({
            severity: 'info',
            summary: 'Discount Rejected',
            detail: 'Pending discount has been rejected.',
          });
          this.pendingDiscountsCount.update(c => Math.max(0, c - 1));
          this.loadProductDiscounts();
        },
        error: (err: HttpErrorResponse) => {
          console.error('Failed to reject discount', err);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err.error?.message || 'Failed to reject discount.',
          });
        },
      });
  }

  onDeleteDiscount(row: EditableCustomerProductDiscountRow): void {
    if (!this.customerId || !row.id || row.isDeleting) return;

    this.confirmationService.confirm({
      message: `Are you sure you want to remove the special discount for "${row.product?.name || row.name}"?`,
      header: 'Confirm Removal',
      icon: 'pi pi-exclamation-triangle',
      acceptButtonStyleClass: 'p-button-danger p-button-sm',
      rejectButtonStyleClass: 'p-button-secondary p-button-text p-button-sm',
      accept: () => {
        this.productDiscounts = this.productDiscounts.map(item =>
          item.id === row.id ? { ...item, isDeleting: true } : item
        );
        this.cdr.detectChanges();

        this.productDiscountsApi
          .delete(this.customerId!, row.id)
          .pipe(
            finalize(() => {
              this.productDiscounts = this.productDiscounts.map(item =>
                item.id === row.id ? { ...item, isDeleting: false } : item
              );
              this.cdr.detectChanges();
            }),
            takeUntil(this.destroy$)
          )
          .subscribe({
            next: () => {
              this.messageService.add({
                severity: 'info',
                summary: 'Discount Removed',
                detail: 'Special product discount has been removed.',
              });
              if (
                row.customerProductDiscount?.status === CustomerProductDiscountStatus.PENDING ||
                row.customerProductDiscount?.status === CustomerProductDiscountStatus.PENDING_ADJUSTMENT
              ) {
                this.pendingDiscountsCount.update(c => Math.max(0, c - 1));
              }
              this.loadProductDiscounts();
            },
            error: (err: HttpErrorResponse) => {
              console.error('Failed to delete product discount', err);
              this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: err.error?.message || 'Failed to remove discount.',
              });
            },
          });
      },
    });
  }

  getStatusBadgeClass(status?: CustomerProductDiscountStatus | null): string {
    switch (status) {
      case CustomerProductDiscountStatus.APPROVED:
        return 'status-badge-active';
      case CustomerProductDiscountStatus.PENDING:
        return 'status-badge-pending';
      case CustomerProductDiscountStatus.PENDING_ADJUSTMENT:
        return 'status-badge-adjustment';
      case CustomerProductDiscountStatus.REJECTED:
        return 'status-badge-rejected';
      default:
        return 'status-badge-none';
    }
  }

  getStatusLabel(status?: CustomerProductDiscountStatus | null): string {
    switch (status) {
      case CustomerProductDiscountStatus.APPROVED:
        return 'Active';
      case CustomerProductDiscountStatus.PENDING:
        return 'Pending Approval';
      case CustomerProductDiscountStatus.PENDING_ADJUSTMENT:
        return 'Pending Adjustment';
      case CustomerProductDiscountStatus.REJECTED:
        return 'Rejected';
      default:
        return 'No Discount';
    }
  }

  hasCustomDiscount(row: EditableCustomerProductDiscountRow): boolean {
    return !!row.customerProductDiscount;
  }

  isRowSaveDisabled(row: EditableCustomerProductDiscountRow): boolean {
    if (row.isSaving || row.editPrice === null || row.editPrice === undefined || row.editPrice < 0) {
      return true;
    }

    if (row.editPrice >= row.defaultPrice) {
      return true;
    }

    const existingPrice = this.getExistingDiscountPrice(row);
    return existingPrice !== null && this.isSamePrice(row.editPrice, existingPrice);
  }

  private getExistingDiscountPrice(row: EditableCustomerProductDiscountRow): number | null {
    const discount = row.customerProductDiscount;
    if (!discount) return null;
    const current = discount.adjustedPrice ?? discount.price;
    return current === null || current === undefined ? null : Number(current);
  }

  private isSamePrice(left: number, right: number): boolean {
    return Math.abs(left - right) < 0.0001;
  }

  saveDiscount(): void {
    if (!this.customerId) return;
    const val = this.discountInput();
    if (val < 0 || val > 100) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Invalid Discount',
        detail: 'Discount percentage must be between 0 and 100.',
      });
      return;
    }

    this.savingDiscount.set(true);
    this.discountsApi.update(this.customerId, val).subscribe({
      next: () => {
        this.savingDiscount.set(false);
        if (this.customer()) {
          this.customer.update(c => (c ? { ...c, discount: val } : null));
        }
        this.messageService.add({
          severity: 'success',
          summary: 'Discount Updated',
          detail: `Customer discount set to ${val}%.`,
        });
      },
      error: err => {
        console.error('Failed to update discount', err);
        this.savingDiscount.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to update customer discount.',
        });
      },
    });
  }

  clearDiscount(): void {
    if (!this.customerId) return;
    this.savingDiscount.set(true);
    this.discountsApi.delete(this.customerId).subscribe({
      next: () => {
        this.savingDiscount.set(false);
        this.discountInput.set(0);
        if (this.customer()) {
          this.customer.update(c => (c ? { ...c, discount: 0 } : null));
        }
        this.messageService.add({
          severity: 'info',
          summary: 'Discount Cleared',
          detail: 'Customer discount reset to 0%.',
        });
      },
      error: err => {
        console.error('Failed to clear discount', err);
        this.savingDiscount.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to clear customer discount.',
        });
      },
    });
  }

  saveNote(): void {
    if (!this.customerId) return;
    const val = this.noteInput().trim();

    this.savingNote.set(true);
    this.notesApi.update(this.customerId, val || null).subscribe({
      next: () => {
        this.savingNote.set(false);
        if (this.customer()) {
          this.customer.update(c => (c ? { ...c, note: val } : null));
        }
        this.messageService.add({
          severity: 'success',
          summary: 'Note Saved',
          detail: 'Customer internal note updated.',
        });
      },
      error: err => {
        console.error('Failed to save note', err);
        this.savingNote.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to save customer note.',
        });
      },
    });
  }

  clearNote(): void {
    if (!this.customerId) return;
    this.savingNote.set(true);
    this.notesApi.delete(this.customerId).subscribe({
      next: () => {
        this.savingNote.set(false);
        this.noteInput.set('');
        if (this.customer()) {
          this.customer.update(c => (c ? { ...c, note: '' } : null));
        }
        this.messageService.add({
          severity: 'info',
          summary: 'Note Cleared',
          detail: 'Customer internal note removed.',
        });
      },
      error: err => {
        console.error('Failed to clear note', err);
        this.savingNote.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to clear customer note.',
        });
      },
    });
  }

  viewOrder(orderId: string) {
    this.router.navigate(['/orders', orderId]);
  }

  canRemoveTwoFactor(): boolean {
    return this.authService.canRemoveCustomerTwoFactor();
  }

  confirmRemoveCustomerTwoFactor(c: MappedCustomerDetail): void {
    if (this.removingTwoFactor()) return;

    this.confirmationService.confirm({
      header: 'Remove Customer 2FA',
      message: `Are you sure you want to remove two-factor authentication for ${c.name}? This will allow the customer to log in without TOTP verification.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Remove 2FA',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.removingTwoFactor.set(true);
        this.authApi.adminRemoveTwoFactor(c.id).subscribe({
          next: res => {
            this.removingTwoFactor.set(false);
            this.messageService.add({
              severity: 'success',
              summary: '2FA Removed',
              detail: res.message || `2FA removed for ${c.name}`,
            });
            this.customer.update(curr => (curr ? { ...curr, isTwoFactorEnabled: false } : null));
          },
          error: err => {
            this.removingTwoFactor.set(false);
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err.error?.message || 'Failed to remove 2FA.',
            });
          },
        });
      },
    });
  }

  onBack() {
    this.router.navigate(['customers']);
  }
}
