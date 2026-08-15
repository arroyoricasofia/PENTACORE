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
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { MessageModule } from 'primeng/message';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { SkeletonModule } from 'primeng/skeleton';
import {
  DiscrepancyReport,
  DiscrepancyReportReason,
  DiscrepancyReportStatus,
  Meta,
  PermissionAction,
  Warehouse,
} from '@pentacore/models';
import { DiscrepancyReportIndexParams } from '@pentacore/validators';
import { Subject, merge, of } from 'rxjs';
import {
  debounceTime,
  distinctUntilChanged,
  takeUntil,
  tap,
  switchMap,
  catchError,
} from 'rxjs/operators';
import { DiscrepancyReportsApiService } from '../../services/discrepancy-reports-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';
import { AuthService } from '../../../../core/services/auth-service';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

type TabKey = 'all' | DiscrepancyReportStatus;

interface StatusTab {
  label: string;
  value: TabKey;
}

function getStatusLabel(status: DiscrepancyReportStatus): string {
  switch (status) {
    case DiscrepancyReportStatus.PENDING:
      return 'For Review';
    case DiscrepancyReportStatus.APPROVED:
      return 'Approved';
    case DiscrepancyReportStatus.PENDING_RECEIPT:
      return 'Pending';
    case DiscrepancyReportStatus.REJECTED:
      return 'Rejected';
    default:
      return status;
  }
}

function getReasonLabel(reason: DiscrepancyReportReason | string): string {
  const map: Record<string, string> = {
    [DiscrepancyReportReason.MISHANDLED]: 'Mishandled',
    [DiscrepancyReportReason.DAMAGED_IN_TRANSIT]: 'Damaged in Transit',
    [DiscrepancyReportReason.DAMAGED_DURING_LOADING]: 'Damaged During Loading',
    [DiscrepancyReportReason.DAMAGED_DURING_UNLOADING]: 'Damaged During Unloading',
    [DiscrepancyReportReason.DAMAGED_DURING_STORAGE]: 'Damaged During Storage',
    [DiscrepancyReportReason.FOUND_DAMAGED]: 'Found Damaged',
    [DiscrepancyReportReason.DEFECTIVE_ON_ARRIVAL]: 'Defective on Arrival',
    [DiscrepancyReportReason.PACKAGING_FAILURE]: 'Packaging Failure',
    [DiscrepancyReportReason.WATER_DAMAGE]: 'Water Damage',
    [DiscrepancyReportReason.PEST_DAMAGE]: 'Pest Damage',
    [DiscrepancyReportReason.EXPIRED]: 'Expired',
    [DiscrepancyReportReason.THEFT_OR_LOSS]: 'Theft or Loss',
    [DiscrepancyReportReason.EQUIPMENT_MALFUNCTION]: 'Equipment Malfunction',
    [DiscrepancyReportReason.OTHER]: 'Other',
  };
  return map[reason] ?? reason;
}

@Component({
  selector: 'app-discrepancy-reports-page',
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    InputGroupModule,
    InputGroupAddonModule,
    AutoCompleteModule,
    SelectModule,
    PaginatorModule,
    ToastModule,
    ProgressSpinnerModule,
    MessageModule,
    SkeletonModule,
  ],
  providers: [MessageService],
  templateUrl: './discrepancy-reports-page.html',
  styleUrl: './discrepancy-reports-page.scss',
})
export class DiscrepancyReportsPage implements OnInit, OnDestroy {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private api = inject(DiscrepancyReportsApiService);
  private warehouseApi = inject(WarehouseApiService);
  protected authService = inject(AuthService);
  private messageService = inject(MessageService);
  private cdr = inject(ChangeDetectorRef);
  protected PermissionAction = PermissionAction;

  // ── State (Signals) ───────────────────────────────────────
  reports = signal<DiscrepancyReport[]>([]);
  displayedReports = signal<DiscrepancyReport[]>([]);
  isLoading = signal<boolean>(true);
  meta = signal<Meta | null>(null);
  errorMessage = signal<string | null>(null);

  private destroy$ = new Subject<void>();
  private searchSubject = new Subject<string>();
  private triggerLoad$ = new Subject<void>();

  searchQuery = '';
  activeTab: TabKey = 'all';
  selectedWarehouse = '';
  pageSize = 10;
  currentPage = 1;

  warehouseOptions: { label: string; value: string }[] = [];

  tabs: StatusTab[] = [
    { label: 'All', value: 'all' },
    ...Object.values(DiscrepancyReportStatus).map(status => ({
      label: getStatusLabel(status),
      value: status as TabKey,
    })),
  ];

  // ── Lifecycle ─────────────────────────────────────────────
  ngOnInit(): void {
    this.titleService.setTitle(`Discrepancy Reports | ${this.brandThemeService.companyName()}`);
    this.loadWarehouses();

    const searchTrigger$ = this.searchSubject.pipe(debounceTime(400), distinctUntilChanged());

    merge(this.triggerLoad$, searchTrigger$)
      .pipe(
        tap(() => {
          this.isLoading.set(true);
          this.errorMessage.set(null);
          this.cdr.detectChanges();
        }),
        switchMap(() => {
          const params: DiscrepancyReportIndexParams = { page: this.currentPage, pageSize: this.pageSize };
          if (this.selectedWarehouse) params.warehouseId = this.selectedWarehouse;
          if (this.activeTab !== 'all') params.status = [this.activeTab as DiscrepancyReportStatus];
          if (this.searchQuery.trim()) params.query = this.searchQuery.trim();

          return this.api.getAll(params).pipe(
            catchError((err: HttpErrorResponse) => {
              console.error('[DiscrepancyReportsPage] load error:', err);
              const msg = err.error?.message || err.message || 'Failed to load discrepancy reports';
              this.errorMessage.set(msg);
              this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: msg,
                life: 4000,
              });
              return of({ discrepancyReports: [] as DiscrepancyReport[], meta: null as Meta | null });
            })
          );
        }),
        takeUntil(this.destroy$)
      )
      .subscribe(response => {
        if (response && response.discrepancyReports) {
          this.reports.set(response.discrepancyReports);
          this.meta.set(response.meta);
        } else {
          this.reports.set([]);
          this.meta.set(null);
        }
        const sorted =
          this.activeTab === 'all'
            ? [...this.reports()].sort((a, b) => {
                const aIsPending = a.status === DiscrepancyReportStatus.PENDING ? 0 : 1;
                const bIsPending = b.status === DiscrepancyReportStatus.PENDING ? 0 : 1;
                return aIsPending - bIsPending;
              })
            : this.reports();
        this.displayedReports.set(sorted);
        this.isLoading.set(false);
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
          summary: 'Report Created',
          detail: 'Discrepancy report has been successfully submitted.',
        },
        approved: {
          severity: 'success',
          summary: 'Report Approved',
          detail: 'The discrepancy report has been approved and stock has been adjusted.',
        },
        rejected: {
          severity: 'warn',
          summary: 'Report Rejected',
          detail: 'The discrepancy report has been rejected.',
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
    this.router.navigate(['/discrepancies/create']);
  }

  onViewDetails(report: DiscrepancyReport): void {
    this.router.navigate(['/discrepancies', report.id]);
  }

  // ── Display helpers ───────────────────────────────────────
  getStatusLabel(status: DiscrepancyReportStatus): string {
    return getStatusLabel(status);
  }

  getReasonLabel(reason: string): string {
    return getReasonLabel(reason as DiscrepancyReportReason);
  }

  getStatusClass(status: DiscrepancyReportStatus): string {
    switch (status) {
      case DiscrepancyReportStatus.PENDING:
        return 'chipPending';
      case DiscrepancyReportStatus.PENDING_RECEIPT:
        return 'chipPendingReceipt';
      case DiscrepancyReportStatus.APPROVED:
        return 'chipApproved';
      case DiscrepancyReportStatus.REJECTED:
        return 'chipRejected';
      default:
        return '';
    }
  }

  getDotClass(status: DiscrepancyReportStatus): string {
    switch (status) {
      case DiscrepancyReportStatus.PENDING:
        return 'dotAmber';
      case DiscrepancyReportStatus.PENDING_RECEIPT:
        return 'dotPurple';
      case DiscrepancyReportStatus.APPROVED:
        return 'dotGreen';
      case DiscrepancyReportStatus.REJECTED:
        return 'dotRed';
      default:
        return '';
    }
  }

  getDateLabel(report: DiscrepancyReport): string {
    if (!report.createdAt) return '';
    const d = new Date(report.createdAt).toLocaleDateString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
    });
    if (report.status === DiscrepancyReportStatus.APPROVED) return `Approved: ${d}`;
    if (report.status === DiscrepancyReportStatus.REJECTED) return `Rejected: ${d}`;
    return `Submitted: ${d}`;
  }
}
