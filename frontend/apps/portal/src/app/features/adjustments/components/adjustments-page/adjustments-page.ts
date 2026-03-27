import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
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
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { Adjustment, AdjustmentStatus, Meta, User, Warehouse } from '@pentacore/models';
import { AdjustmentIndexRequestRaw } from '@pentacore/validators';
import { AdjustmentApiService } from '../../services/adjustment-api';
import { WarehouseApiService } from '../../../warehouses/services/warehouse-api';

/** Tab key is either 'all' or one of the backend AdjustmentStatus enum values */
type TabKey = 'all' | AdjustmentStatus;

interface StatusTab {
  label: string;
  value: TabKey;
}

/** Map AdjustmentStatus values to user-friendly tab labels */
function getStatusTabLabel(status: AdjustmentStatus): string {
  switch (status) {
    case AdjustmentStatus.PENDING: return 'For Approval';
    case AdjustmentStatus.APPROVED: return 'Approved';
    case AdjustmentStatus.REJECTED: return 'Rejected';
    case AdjustmentStatus.CANCELLED: return 'Cancelled';
    default: return status;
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
  ],
  providers: [MessageService],
  templateUrl: './adjustments-page.html',
  styleUrl: './adjustments-page.scss',
})
export class AdjustmentsPage implements OnInit {
  private titleService = inject(Title);

  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private adjustmentApi = inject(AdjustmentApiService);
  private warehouseApi = inject(WarehouseApiService);
  private messageService = inject(MessageService);

  // ── State ─────────────────────────────────────────────────
  adjustments: Adjustment[] = [];
  displayedAdjustments: Adjustment[] = [];
  isLoading = false;
  meta: Meta | null = null;

  searchQuery = '';
  searchSuggestions: string[] = [];
  activeTab: TabKey = 'all';
  selectedWarehouse = '';
  pageSize = 20;
  currentPage = 1;

  warehouseOptions: { label: string; value: string }[] = [];

  /** Tabs derived from the AdjustmentStatus enum so they always
   *  reflect what the backend supports. */
  tabs: StatusTab[] = [
    { label: 'All', value: 'all' },
    ...Object.values(AdjustmentStatus).map(status => ({
      label: getStatusTabLabel(status),
      value: status as TabKey,
    })),
  ];

  // ── Lifecycle ─────────────────────────────────────────────
  ngOnInit(): void {
    this.titleService.setTitle('Adjustments | Pentacore');
    this.loadWarehouses();
    this.loadAdjustments();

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
        setTimeout(() => this.messageService.add({ ...msg, life: 4000 }));
      }
      this.router.navigate([], { replaceUrl: true });
    }
  }

  // ── Data loading ──────────────────────────────────────────
  loadWarehouses(): void {
    this.warehouseApi.getAll().subscribe({
      next: (res: Warehouse[] | { data: Warehouse[] }) => {
        const list: Warehouse[] = Array.isArray(res) ? res : res.data ?? [];
        this.warehouseOptions = [
          { label: 'All Warehouses', value: '' },
          ...list.map((w) => ({ label: w.name, value: w.id })),
        ];
      },
    });
  }

  loadAdjustments(): void {
    this.isLoading = true;

    const params: AdjustmentIndexRequestRaw = { page: this.currentPage };

    if (this.selectedWarehouse) {
      params.warehouse_id = this.selectedWarehouse;
    }

    if (this.activeTab !== 'all') {
      params.status = [this.activeTab as AdjustmentStatus];
    }

    this.adjustmentApi.getAll(params).subscribe({
      next: (response: Adjustment[] | { data: Adjustment[]; meta: Meta }) => {
        if (!Array.isArray(response) && response.data) {
          this.adjustments = response.data;
          this.meta = response.meta;
        } else if (Array.isArray(response)) {
          this.adjustments = response;
          this.meta = null;
        } else {
          this.adjustments = [];
          this.meta = null;
        }

        this.applyClientSearch();
        this.isLoading = false;
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load adjustments',
          life: 4000,
        });
        this.adjustments = [];
        this.displayedAdjustments = [];
        this.isLoading = false;
      },
    });
  }

  /**
   * BACKEND LIMITATION — Client-Side Search Workaround:
   *
   * The `AdjustmentIndexRequestRawSchema` validator at
   * `packages/validators/src/adjustment/adjustment_index_request.validator.ts`
   * only accepts `page`, `warehouse_id`, and `status[]` query parameters.
   * It does NOT support a `query` or `search` parameter, and the
   * `AdjustmentsController.index()` method does not implement text search.
   *
   * This client-side filter is a temporary workaround that searches only
   * within the current page of results. All filtered fields (`id`,
   * `warehouse.name`, `reason`) exist on the `Adjustment` DTO at
   * `packages/models/src/Dtos/adjustment/adjustment.dto.ts`.
   *
   * RECOMMENDED BACKEND WORK: Add a `query` parameter to the
   * `AdjustmentIndexRequestRawSchema` and implement server-side search
   * in `AdjustmentsService.adjustmentsIndex()`.
   */
  applyClientSearch(): void {
    const q = (typeof this.searchQuery === 'string' ? this.searchQuery : '').toLowerCase().trim();
    if (!q) {
      this.displayedAdjustments = this.adjustments;
      return;
    }
    this.displayedAdjustments = this.adjustments.filter(
      (a) =>
        a.id.toLowerCase().includes(q) ||
        (a.warehouse?.name ?? '').toLowerCase().includes(q) ||
        (a.reason ?? '').toLowerCase().includes(q)
    );
  }

  setTab(tab: TabKey): void {
    this.activeTab = tab;
    this.currentPage = 1;
    this.loadAdjustments();
  }

  onWarehouseChange(): void {
    this.currentPage = 1;
    this.loadAdjustments();
  }

  onSearch(event: AutoCompleteCompleteEvent): void {
    this.searchQuery = event.query;
    this.applyClientSearch();

    const q = event.query.toLowerCase();
    const matches = new Set<string>();
    this.adjustments.forEach((a) => {
      if ((a.warehouse?.name ?? '').toLowerCase().includes(q)) matches.add(a.warehouse!.name);
    });
    this.searchSuggestions = Array.from(matches);
  }

  onSearchSelect(): void {
    this.applyClientSearch();
  }

  onSearchClear(): void {
    this.searchQuery = '';
    this.applyClientSearch();
  }

  // ── Pagination ────────────────────────────────────────────
  onPageChange(event: PaginatorState): void {
    this.currentPage = (event.page ?? 0) + 1;
    this.pageSize = event.rows ?? 20;
    this.loadAdjustments();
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
