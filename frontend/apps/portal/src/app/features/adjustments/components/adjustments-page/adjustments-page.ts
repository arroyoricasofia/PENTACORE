import { Title } from '@angular/platform-browser';
import { Component, OnInit, OnDestroy, inject, signal, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { AutoCompleteModule, AutoCompleteCompleteEvent } from 'primeng/autocomplete';
import { SelectModule } from 'primeng/select';
import { MenuModule } from 'primeng/menu';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { MessageModule } from 'primeng/message';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { SkeletonModule } from 'primeng/skeleton';
import {
  Adjustment,
  AdjustmentStatus,
  Meta,
  User,
  Warehouse,
  PermissionAction,
} from '@pentacore/models';
import { AdjustmentIndexRequestRaw } from '@pentacore/validators';
import { Subject, merge, of } from 'rxjs';
import {
  debounceTime,
  distinctUntilChanged,
  takeUntil,
  tap,
  switchMap,
  catchError,
} from 'rxjs/operators';
import { AdjustmentApiService } from '../../services/adjustment-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { AuthService } from '../../../../core/services/auth-service';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

/** Tab key is either 'all' or one of the backend AdjustmentStatus enum values */
type TabKey = 'all' | AdjustmentStatus;

interface StatusTab {
  label: string;
  value: TabKey;
}

/** Map AdjustmentStatus values to user-friendly tab labels */
function getStatusTabLabel(status: AdjustmentStatus): string {
  switch (status) {
    case AdjustmentStatus.PENDING:
      return 'For Approval';
    case AdjustmentStatus.APPROVED:
      return 'Approved';
    case AdjustmentStatus.REJECTED:
      return 'Rejected';
    case AdjustmentStatus.CANCELLED:
      return 'Cancelled';
    default:
      return status;
  }
}

@Component({
  selector: 'app-adjustments-page',
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    InputGroupModule,
    InputGroupAddonModule,
    AutoCompleteModule,
    SelectModule,
    MenuModule,
    PaginatorModule,
    ToastModule,
    ProgressSpinnerModule,
    MessageModule,
    SkeletonModule,
  ],
  providers: [MessageService],
  templateUrl: './adjustments-page.html',
  styleUrl: './adjustments-page.scss',
})
export class AdjustmentsPage implements OnInit, OnDestroy {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private adjustmentApi = inject(AdjustmentApiService);
  private warehouseApi = inject(WarehouseApiService);
  protected authService = inject(AuthService);
  private messageService = inject(MessageService);
  private cdr = inject(ChangeDetectorRef);
  protected PermissionAction = PermissionAction;

  // ── State (Signals) ───────────────────────────────────────
  adjustments = signal<Adjustment[]>([]);
  displayedAdjustments = signal<Adjustment[]>([]);
  isLoading = signal<boolean>(true);
  meta = signal<Meta | null>(null);
  errorMessage = signal<string | null>(null);

  private destroy$ = new Subject<void>();
  private searchSubject = new Subject<string>();
  private triggerLoad$ = new Subject<void>();

  searchQuery = '';
  activeTab: TabKey = 'all';
  selectedWarehouse = '';
  pageSize = 20;
  currentPage = 1;

  warehouseOptions: { label: string; value: string }[] = [];

  tabs: StatusTab[] = [
    { label: 'All', value: 'all' },
    ...Object.values(AdjustmentStatus).map(status => ({
      label: getStatusTabLabel(status),
      value: status as TabKey,
    })),
  ];

  // ── Lifecycle ─────────────────────────────────────────────
  ngOnInit(): void {
    this.titleService.setTitle(`Adjustments | ${this.brandThemeService.companyName()}`);
    this.loadWarehouses();

    /**
     * Unified reactive stream for loading adjustments.
     * Combines manual triggers (filters/pagination) and debounced search.
     */
    const searchTrigger$ = this.searchSubject.pipe(debounceTime(400), distinctUntilChanged());

    merge(this.triggerLoad$, searchTrigger$)
      .pipe(
        tap(() => {
          this.isLoading.set(true);
          this.errorMessage.set(null);
          this.cdr.detectChanges();
        }),
        switchMap(() => {
          const params: AdjustmentIndexRequestRaw = { page: this.currentPage };
          if (this.selectedWarehouse) params.warehouse_id = this.selectedWarehouse;
          if (this.activeTab !== 'all') params.status = [this.activeTab as AdjustmentStatus];
          if (this.searchQuery.trim()) params.query = this.searchQuery.trim();

          return this.adjustmentApi.getAll(params).pipe(
            catchError((err: HttpErrorResponse) => {
              console.error('[AdjustmentsPage] load error:', err);
              const msg = err.error?.message || err.message || 'Failed to load adjustments';
              this.errorMessage.set(msg);
              this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: msg,
                life: 4000,
              });
              return of({ adjustments: [] as Adjustment[], meta: null as Meta | null });
            })
          );
        }),
        takeUntil(this.destroy$)
      )
      .subscribe(response => {
        if (response && response.adjustments) {
          this.adjustments.set(response.adjustments);
          this.meta.set(response.meta);
        } else {
          this.adjustments.set([]);
          this.meta.set(null);
        }
        this.displayedAdjustments.set(this.adjustments());
        this.isLoading.set(false);

        // Force change detection to ensure UI updates immediately (crucial in zone-less apps)
        this.cdr.detectChanges();
      });

    // Initial load
    this.triggerLoad$.next();

    // Handle toast messages from returning navigation
    const toast = this.route.snapshot.queryParamMap.get('toast');
    if (toast) {
      const messages: Record<string, { severity: string; summary: string; detail: string }> = {
        created: {
          severity: 'success',
          summary: 'Request Created',
          detail: 'Adjustment request has been successfully created.',
        },
        accepted: {
          severity: 'success',
          summary: 'Request Accepted',
          detail: 'The adjustment request has been accepted.',
        },
        rejected: {
          severity: 'error',
          summary: 'Request Rejected',
          detail: 'The adjustment request has been rejected.',
        },
      };
      const msg = messages[toast];
      if (msg) {
        setTimeout(() => {
          this.messageService.add({ ...msg, life: 4000 });
          this.cdr.detectChanges();
        });
      }
      this.router.navigate([], { replaceUrl: true });
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ── Data loading ──────────────────────────────────────────
  loadWarehouses(): void {
    const warehouses$ = this.authService.hasPermission(PermissionAction.WAREHOUSE_READ)
      ? this.warehouseApi.getAll()
      : this.warehouseApi.getMyWarehouses();

    warehouses$.subscribe({
      next: (res: Warehouse[] | { data: Warehouse[] }) => {
        const list: Warehouse[] = Array.isArray(res) ? res : (res.data ?? []);

        const isRestricted = this.authService.isWarehouseRestricted();
        const allowedIds = this.authService.allowedWarehouseIds() || [];

        const filtered = isRestricted ? list.filter(w => allowedIds.includes(w.id)) : list;

        const options = filtered.map(w => ({ label: w.name, value: w.id }));

        if (filtered.length > 1) {
          this.warehouseOptions = [{ label: 'All Warehouses', value: '' }, ...options];
        } else {
          this.warehouseOptions = options;
          if (filtered.length === 1) {
            this.selectedWarehouse = filtered[0].id;
            this.triggerLoad$.next();
          }
        }
        this.cdr.detectChanges();
      },
    });
  }

  // ── Handlers ─────────────────────────────────────────────
  onSearchChange(): void {
    this.currentPage = 1;
    this.searchSubject.next(this.searchQuery);
  }

  setTab(tab: TabKey): void {
    this.activeTab = tab;
    this.currentPage = 1;
    this.triggerLoad$.next();
  }

  onWarehouseChange(): void {
    this.currentPage = 1;
    this.triggerLoad$.next();
  }

  onSearch(event: AutoCompleteCompleteEvent): void {
    this.searchQuery = event.query;
    this.onSearchChange();
  }

  onSearchSelect(): void {
    this.onSearchChange();
  }

  onSearchClear(): void {
    this.searchQuery = '';
    this.onSearchChange();
  }

  onPageChange(event: PaginatorState): void {
    this.currentPage = (event.page ?? 0) + 1;
    this.pageSize = event.rows ?? 20;
    this.triggerLoad$.next();
  }

  // ── Navigation ────────────────────────────────────────────
  onCreateNew(): void {
    this.router.navigate(['/adjustments/create']);
  }

  onViewDetails(adjustment: Adjustment): void {
    this.router.navigate(['/adjustments/details'], {
      queryParams: { id: adjustment.id },
    });
  }

  // ── Display helpers ───────────────────────────────────────
  getStatusLabel(status: AdjustmentStatus): string {
    return getStatusTabLabel(status);
  }

  getStatusClass(status: AdjustmentStatus): string {
    switch (status) {
      case AdjustmentStatus.PENDING:
        return 'chipForApproval';
      case AdjustmentStatus.APPROVED:
        return 'chipApproved';
      case AdjustmentStatus.REJECTED:
      case AdjustmentStatus.CANCELLED:
        return 'chipCancelled';
      default:
        return '';
    }
  }

  getDotClass(status: AdjustmentStatus): string {
    switch (status) {
      case AdjustmentStatus.PENDING:
        return 'dotBlue';
      case AdjustmentStatus.APPROVED:
        return 'dotGrey';
      case AdjustmentStatus.REJECTED:
      case AdjustmentStatus.CANCELLED:
        return 'dotRed';
      default:
        return '';
    }
  }

  getDateLabel(adjustment: Adjustment): string {
    if (!adjustment.createdAt) return '';
    const d = new Date(adjustment.createdAt).toLocaleDateString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
    });
    if (adjustment.status === AdjustmentStatus.APPROVED) return `Approved: ${d}`;
    if (adjustment.status === AdjustmentStatus.REJECTED) return `Rejected: ${d}`;
    return d;
  }

  getUserName(user: User | null): string {
    if (!user) return '';
    if (user.name) return user.name;
    if (user.firstName || user.lastName) {
      return `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim();
    }
    return user.email ?? '';
  }
}
