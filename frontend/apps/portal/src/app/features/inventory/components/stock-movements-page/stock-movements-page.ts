import { Title } from '@angular/platform-browser';
import { Component, effect, inject, OnInit, OnDestroy, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { DatePickerModule } from 'primeng/datepicker';
import { CheckboxModule } from 'primeng/checkbox';
import { TagModule } from 'primeng/tag';
import { SelectModule } from 'primeng/select';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { MessageModule } from 'primeng/message';
import { SkeletonModule } from 'primeng/skeleton';
import { TooltipModule } from 'primeng/tooltip';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputTextModule } from 'primeng/inputtext';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { DatePipe, NgClass, TitleCasePipe } from '@angular/common';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, finalize } from 'rxjs/operators';
import { StockMovementStore } from '../../store/stock-movement.store';
import { AuthService } from '../../../../core/services/auth-service';
import {
  PermissionAction,
  StockMovement,
  StockMovementReference,
  StockMovementTransaction,
  SupplyType,
} from '@pentacore/models';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import { CreateReportModal, GenerateReportEvent } from '../create-report-modal/create-report-modal';
import { InventoryReportsApiService } from '../../services/inventory-reports-api';
import { InventoryMovementsHeader } from '../inventory-movements-header/inventory-movements-header';

@Component({
  selector: 'app-stock-movements-page',
  standalone: true,
  imports: [
    FormsModule,
    ButtonModule,
    TableModule,
    DatePickerModule,
    CheckboxModule,
    TagModule,
    SelectModule,
    ProgressSpinnerModule,
    MessageModule,
    SkeletonModule,
    TooltipModule,
    InputGroupModule,
    InputGroupAddonModule,
    InputTextModule,
    ToastModule,
    DatePipe,
    NgClass,
    TitleCasePipe,
    CreateReportModal,
    InventoryMovementsHeader,
  ],
  providers: [MessageService],
  templateUrl: './stock-movements-page.html',
  styleUrl: './stock-movements-page.scss',
})
export class StockMovementsPage implements OnInit, OnDestroy {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);

  readonly store = inject(StockMovementStore);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  protected authService = inject(AuthService);
  private reportsApi = inject(InventoryReportsApiService);
  private messageService = inject(MessageService);

  readonly PermissionAction = PermissionAction;
  readonly SupplyType = SupplyType;

  // ── Report Generation ──────────────────────────────────────────
  showCreateReportModal = signal(false);
  isGeneratingReport = signal(false);
  currentWarehouseId: string | null = null;

  // ── Search ─────────────────────────────────────────────────────
  searchQuery = '';
  private searchSubject = new Subject<void>();
  private searchSub?: Subscription;

  // ── Date range ─────────────────────────────────────────────────
  startDate: Date | null = null;
  endDate: Date | null = null;
  useCurrentDateAsEnd = false;

  constructor() {
    // React to store parameter changes to fetch data & summary
    effect(() => {
      this.store.load(this.store.apiParams());
      this.store.loadSummary(this.store.summaryParams());
    });
  }

  ngOnInit(): void {
    this.titleService.setTitle(`Stock Movements | ${this.brandThemeService.companyName()}`);

    this.searchSub = this.searchSubject.pipe(debounceTime(300)).subscribe(() => {
      this.updateRoute({ query: this.searchQuery.trim() || null, page: 1 });
    });

    // Read route query params to sync store state and local inputs
    this.route.queryParamMap.subscribe(params => {
      const warehouseId = params.get('warehouse_id');
      const from = params.get('from');
      const to = params.get('to');
      const query = params.get('query') ?? '';
      const category = params.has('category') ? Number(params.get('category')) : null;
      const page = params.has('page') ? Number(params.get('page')) : 1;
      const pageSize = params.has('page_size') ? Number(params.get('page_size')) : 10;

      // Update UI Inputs
      this.currentWarehouseId = warehouseId;
      this.startDate = from ? new Date(from) : null;
      this.endDate = to ? new Date(to) : null;
      this.searchQuery = query;

      // Update NgRx Store
      this.store.patch({
        warehouseId,
        fromDate: from,
        toDate: to,
        query,
        category,
        page,
        pageSize,
      });
    });
  }

  ngOnDestroy(): void {
    this.searchSub?.unsubscribe();
  }

  onSearchInput(): void {
    this.searchSubject.next();
  }

  onSearchClear(): void {
    this.searchQuery = '';
    this.updateRoute({ query: null, page: 1 });
  }

  onCategorySelect(categoryId: number | null): void {
    this.updateRoute({ category: categoryId, page: 1 });
  }

  private updateRoute(
    queryParams: Partial<
      Record<'page' | 'page_size' | 'from' | 'to' | 'warehouse_id' | 'query' | 'category', string | number | null>
    >
  ): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
    });
  }

  // ── Date filter ────────────────────────────────────────────────
  applyDateFilter(): void {
    const from = this.startDate ? this.startDate.toISOString() : null;
    let to = null;

    if (this.useCurrentDateAsEnd) {
      to = new Date().toISOString();
    } else if (this.endDate) {
      to = this.endDate.toISOString();
    }

    this.updateRoute({ from, to, page: 1 });
  }

  clearDateFilter(): void {
    this.startDate = null;
    this.endDate = null;
    this.useCurrentDateAsEnd = false;
    this.updateRoute({ from: null, to: null, page: 1 });
  }

  // ── Pagination ─────────────────────────────────────────────────
  onPageChange(event: TableLazyLoadEvent): void {
    const first = event.first ?? 0;
    const rows = event.rows ?? this.store.pageSize();
    const page = Math.floor(first / rows) + 1;
    this.updateRoute({ page, page_size: rows });
  }

  getDifferenceClass(quantity: number): string {
    if (quantity > 0) return 'positive-diff';
    if (quantity < 0) return 'negative-diff';
    return '';
  }

  formatDifference(quantity: number): string {
    return quantity > 0 ? `+${quantity}` : `${quantity}`;
  }

  getSupplyTypeLabel(supply: SupplyType | null | undefined): string {
    switch (supply) {
      case SupplyType.GOOD:
        return 'Good';
      case SupplyType.SEMI_DAMAGED:
        return 'Semi-damaged';
      case SupplyType.DAMAGED:
        return 'Damaged';
      default:
        return 'Unknown';
    }
  }

  getSupplyTypeSeverity(
    supply: SupplyType | null | undefined
  ): 'success' | 'warn' | 'danger' | 'secondary' {
    switch (supply) {
      case SupplyType.GOOD:
        return 'success';
      case SupplyType.SEMI_DAMAGED:
        return 'warn';
      case SupplyType.DAMAGED:
        return 'danger';
      default:
        return 'secondary';
    }
  }

  resolveMovementRoute(
    movement: StockMovement
  ): { commands: (string | number)[]; queryParams?: Record<string, string | number> } | null {
    const refId = movement.referenceId?.trim();
    if (!refId) return null;

    const refType = movement.referenceType;
    const trxType = movement.transactionType;

    // 1. Stock Adjustments
    if (
      refType === StockMovementReference.StockAdjustment ||
      (trxType === StockMovementTransaction.ADJUSTMENT &&
        refType !== StockMovementReference.DiscrepancyReport &&
        !refId.startsWith('DR-'))
    ) {
      return {
        commands: ['/adjustments', 'details'],
        queryParams: { id: refId },
      };
    }

    // 2. Discrepancy Reports
    if (refType === StockMovementReference.DiscrepancyReport || refId.startsWith('DR-')) {
      return {
        commands: ['/discrepancies', refId],
      };
    }

    // 3. Purchase Orders / Procurement
    if (refType === StockMovementReference.PurchaseOrder) {
      if (trxType === StockMovementTransaction.INVENTORY_RECEIPT) {
        return {
          commands: ['/receiving', refId, 'details'],
        };
      }
      return {
        commands: ['/purchase-orders', refId, 'details'],
      };
    }

    // 4. Transfers & Inventory Orders (Receiving)
    if (
      refType === StockMovementReference.TransferOrder ||
      refType === StockMovementReference.INVENTORY_ORDER ||
      trxType === StockMovementTransaction.TRANSFER ||
      trxType === StockMovementTransaction.INVENTORY_RECEIPT
    ) {
      return {
        commands: ['/receiving', refId, 'details'],
      };
    }

    // 5. Returns / Refunds
    if (
      refType === StockMovementReference.ReturnOrder ||
      trxType === StockMovementTransaction.RETURN
    ) {
      if (refId.startsWith('RET-ORD-')) {
        const orderId = refId.replace(/^RET-/, '');
        return {
          commands: ['/orders', orderId],
        };
      }
      if (/^RET-\d+$/i.test(refId) || /^\d+$/.test(refId)) {
        const rawNum = refId.replace(/^RET-0*/i, '') || '0';
        return {
          commands: ['/requests/refunds', rawNum],
        };
      }
      return {
        commands: ['/receiving', refId, 'details'],
      };
    }

    // 6. Sales Orders (Default / Fallback)
    if (
      refType === StockMovementReference.SalesOrder ||
      trxType === StockMovementTransaction.SALE ||
      refId.startsWith('ORD-')
    ) {
      return {
        commands: ['/orders', refId],
      };
    }

    return {
      commands: ['/orders', refId],
    };
  }

  getMovementTooltip(movement: StockMovement): string {
    const refType = movement.referenceType;
    const trxType = movement.transactionType;
    const refId = movement.referenceId?.trim() || '';

    if (
      refType === StockMovementReference.StockAdjustment ||
      (trxType === StockMovementTransaction.ADJUSTMENT &&
        refType !== StockMovementReference.DiscrepancyReport &&
        !refId.startsWith('DR-'))
    ) {
      return 'View Adjustment Details';
    }
    if (refType === StockMovementReference.DiscrepancyReport || refId.startsWith('DR-')) {
      return 'View Discrepancy Report';
    }
    if (refType === StockMovementReference.PurchaseOrder) {
      if (trxType === StockMovementTransaction.INVENTORY_RECEIPT) {
        return 'View Receiving Details';
      }
      return 'View Purchase Order';
    }
    if (
      refType === StockMovementReference.TransferOrder ||
      refType === StockMovementReference.INVENTORY_ORDER ||
      trxType === StockMovementTransaction.TRANSFER ||
      trxType === StockMovementTransaction.INVENTORY_RECEIPT
    ) {
      return 'View Receiving Details';
    }
    if (
      refType === StockMovementReference.ReturnOrder ||
      trxType === StockMovementTransaction.RETURN
    ) {
      if (refId.startsWith('RET-ORD-')) {
        return 'View Order Details';
      }
      if (/^RET-\d+$/i.test(refId) || /^\d+$/.test(refId)) {
        return 'View Return Request';
      }
      return 'View Receiving Details';
    }
    if (
      refType === StockMovementReference.SalesOrder ||
      trxType === StockMovementTransaction.SALE ||
      refId.startsWith('ORD-')
    ) {
      return 'View Order Details';
    }
    return 'View Details';
  }

  viewMovementReference(movement: StockMovement): void {
    const target = this.resolveMovementRoute(movement);
    if (target) {
      this.router.navigate(target.commands, {
        queryParams: target.queryParams,
      });
    }
  }

  viewOrderHistory(movement: StockMovement): void {
    this.viewMovementReference(movement);
  }

  // ── Report Generation ──────────────────────────────────────────
  onGenerateReport(event: GenerateReportEvent): void {
    this.isGeneratingReport.set(true);
    this.messageService.add({
      severity: 'info',
      summary: 'Generating Movement Report',
      detail: `Generating ${event.format.toUpperCase()} stock movement report. Please wait...`,
      life: 4000,
    });

    const request$ =
      event.format === 'pdf'
        ? this.reportsApi.downloadMovementPdf(event.params)
        : this.reportsApi.exportMovementCsv(event.params);

    request$
      .pipe(
        finalize(() => {
          this.isGeneratingReport.set(false);
        })
      )
      .subscribe({
        next: (blob: Blob) => {
          const url = window.URL.createObjectURL(blob);
          const anchor = document.createElement('a');
          anchor.href = url;
          const timestamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
          const presetPart =
            event.params.preset && event.params.preset !== 'custom'
              ? `_${event.params.preset}`
              : '';
          anchor.download = `inventory_movements${presetPart}_${timestamp}.${event.format}`;
          anchor.click();
          window.URL.revokeObjectURL(url);

          this.messageService.add({
            severity: 'success',
            summary: 'Report Ready',
            detail: `Stock movement ${event.format.toUpperCase()} report downloaded successfully.`,
          });
        },
        error: (err) => {
          console.error('StockMovementsPage: Failed to generate report', err);
          this.messageService.add({
            severity: 'error',
            summary: 'Generation Failed',
            detail: err?.error?.message || 'Failed to generate stock movement report. Please try again.',
          });
        },
      });
  }
}
