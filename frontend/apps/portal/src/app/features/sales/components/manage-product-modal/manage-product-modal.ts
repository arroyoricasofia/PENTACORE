import {
  Component,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { CommonModule, DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { TooltipModule } from 'primeng/tooltip';
import { TagModule } from 'primeng/tag';
import { SkeletonModule } from 'primeng/skeleton';
import { MessageService } from 'primeng/api';
import {
  Supplier,
} from '@pentacore/models';
import { UpdateSupplierStocksRequestRaw } from '@pentacore/validators';
import { SupplierApiService } from '../../../suppliers/services/supplier-api';
import { SalesApiService } from '../../services/sales-api';
import type { ProductPerformanceWithTrend } from '../sales-page/sales-page';

// ── Local types ─────────────────────────────────────────────────────────────

type SupplierContactStatus = 'NOT_CONTACTED' | 'CONTACTED' | 'RESPONDED';
type ActiveTab = 'levels' | 'suppliers';

export interface SupplierEntry {
  supplier: Supplier;
  status: SupplierContactStatus;
  quantityPromised: number | null;
  price: number | null;
  updatedAt?: string | null;
  // Inline edit state
  isEditing: boolean;
  editPrice: number | null;
  editQuantityPromised: number | null;
  // Computed comparative flags
  isTopRecommended: boolean;
  isFastest: boolean;
  isLowestCost: boolean;
  isHighlyReliable: boolean;
  isFullCoverage: boolean;
  recommendationLabel: string | null;
}

@Component({
  selector: 'app-manage-product-modal',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    ButtonModule,
    InputNumberModule,
    TooltipModule,
    TagModule,
    SkeletonModule,
    DatePipe,
    DecimalPipe,
  ],
  providers: [MessageService],
  templateUrl: './manage-product-modal.html',
  styleUrls: ['./manage-product-modal.scss'],
})
export class ManageProductModal {
  private supplierApi = inject(SupplierApiService);
  private salesApi = inject(SalesApiService);
  private router = inject(Router);
  private messageService = inject(MessageService);

  visible = model<boolean>(false);
  product = input<ProductPerformanceWithTrend | null>(null);
  warehouseId = input<string | undefined>(undefined);

  stockLevelsUpdated = output<{
    skuId: string;
    storeId: string;
    criticalLevel: number;
    lowStockLevel: number;
    bufferStock: number;
  }>();

  // ── UI state ──────────────────────────────────────────────────────────────
  activeTab = signal<ActiveTab>('levels');
  isLoading = signal(false);
  isSavingLevels = signal(false);
  savingCommitmentSupplierId = signal<string | null>(null);

  // ── Tab 1: Stock level fields (pre-filled from product) ───────────────────
  lowStockLevel = signal(0);
  criticalLevel = signal(0);
  bufferStock = signal(0);

  // ── Tab 1: Calculated recommendations ─────────────────────────────────────
  recCriticalLevel = signal<number | null>(null);
  recLowStockLevel = signal<number | null>(null);
  appliedLowStockRec = signal(false);
  appliedCriticalRec = signal(false);

  // ── Tab 2: Supplier data ──────────────────────────────────────────────────
  supplierEntries = signal<SupplierEntry[]>([]);
  allSuppliers = signal<Supplier[]>([]);

  // ── Original values for dirty tracking ────────────────────────────────────
  private originalMap = new Map<string, { status: SupplierContactStatus; quantityPromised: number | null; price: number | null }>();

  // ── Computed ──────────────────────────────────────────────────────────────
  respondedEntries = computed(() =>
    this.supplierEntries().filter(e => e.status === 'RESPONDED')
  );
  supplierCount = computed(() => this.supplierEntries().length);
  hasSuppliers = computed(() => this.supplierEntries().length > 0);

  isLevelsDirty = computed(() => {
    const p = this.product();
    if (!p) return false;
    return (
      this.lowStockLevel() !== (p.lowStockLevel ?? 0) ||
      this.criticalLevel() !== (p.criticalLevel ?? 0) ||
      this.bufferStock() !== (p.bufferStock ?? 0)
    );
  });

  constructor() {
    effect(() => {
      if (this.visible()) {
        this.initFromProduct();
        this.loadSupplierData();
      } else {
        this.resetState();
      }
    });
  }

  // ── Lifecycle helpers ─────────────────────────────────────────────────────

  private initFromProduct(): void {
    const p = this.product();
    if (!p) return;

    // Pre-fill threshold fields from current database values
    this.lowStockLevel.set(p.lowStockLevel ?? 0);
    this.criticalLevel.set(p.criticalLevel ?? 0);
    this.bufferStock.set(p.bufferStock ?? 0);
    this.appliedLowStockRec.set(false);
    this.appliedCriticalRec.set(false);
    this.activeTab.set('levels');
  }

  private resetState(): void {
    this.supplierEntries.set([]);
    this.allSuppliers.set([]);
    this.originalMap.clear();
    this.recCriticalLevel.set(null);
    this.recLowStockLevel.set(null);
    this.appliedLowStockRec.set(false);
    this.appliedCriticalRec.set(false);
    this.isLoading.set(false);
    this.isSavingLevels.set(false);
    this.savingCommitmentSupplierId.set(null);
  }

  // ── Tab 2: Load suppliers and compute ranking ─────────────────────────────

  private loadSupplierData(): void {
    const p = this.product();
    const variationId = p?.variationId;
    if (!variationId) return;

    this.isLoading.set(true);

    // The backend now includes metrics on each supplier, so no secondary call needed
    this.supplierApi.getSupplierStocks(variationId)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (stocks) => {
          this.originalMap.clear();

          const list = Array.isArray(stocks.commitments) ? stocks.commitments : [];
          this.allSuppliers.set(list.map(item => item.supplier));

          const rawEntries: SupplierEntry[] = list.map(item => {
            // Derive status from data: use DB status for RESPONDED, otherwise derive from fields
            const dbStatus = (item.status || 'NOT_CONTACTED') as SupplierContactStatus;
            const hasPrice = item.price !== null && item.price !== undefined && Number(item.price) > 0;
            const hasQty = item.quantityPromised !== null && item.quantityPromised !== undefined && Number(item.quantityPromised) > 0;
            let status: SupplierContactStatus;
            if (hasPrice && hasQty) {
              status = 'RESPONDED';
            } else if (dbStatus === 'RESPONDED' || dbStatus === 'CONTACTED') {
              // Preserve DB status if it was explicitly set
              status = dbStatus;
            } else {
              status = 'NOT_CONTACTED';
            }

            if (item.supplier?.id) {
              this.originalMap.set(item.supplier.id, {
                status,
                quantityPromised: item.quantityPromised ?? null,
                price: item.price ?? null,
              });
            }

            return {
              supplier: item.supplier,
              status,
              quantityPromised: item.quantityPromised ?? null,
              price: item.price ?? null,
              updatedAt: item.updatedAt ?? null,
              isEditing: false,
              editPrice: item.price ?? null,
              editQuantityPromised: item.quantityPromised ?? null,
              isTopRecommended: false,
              isFastest: false,
              isLowestCost: false,
              isHighlyReliable: false,
              isFullCoverage: false,
              recommendationLabel: null,
            };
          });

          // Compute recommendations and ranking
          this.computeRanking(rawEntries);
          this.computeThresholdRecommendations(rawEntries);
        },
        error: err => {
          console.error('Failed to load supplier data:', err);
        },
      });
  }

  // ── Recommendation Engine ─────────────────────────────────────────────────

  private computeRanking(entries: SupplierEntry[]): void {
    const p = this.product();
    if (!p || entries.length === 0) {
      this.supplierEntries.set(entries);
      return;
    }

    const riskStatus = p.riskStatus;
    const isOverstock = riskStatus === 'Overstock';
    const isEmergency = riskStatus === 'Critical' || riskStatus === 'High Risk';
    const shortfall = this.calculateRawShortfall();

    // --- Comparative badges (relative to all entries with data) ---
    const quotedEntries = entries.filter(e => e.price != null && e.price > 0);
    const metricsEntries = entries.filter(e => e.supplier.metrics?.avgLeadTimeDays != null);
    const reliabilityEntries = entries.filter(e => e.supplier.metrics?.onTimeDeliveryRate != null);

    // Lowest Cost
    if (quotedEntries.length > 0) {
      const minPrice = Math.min(...quotedEntries.map(e => e.price!));
      for (const e of entries) {
        e.isLowestCost = e.price != null && e.price === minPrice;
      }
    }

    // Fastest Delivery
    if (metricsEntries.length > 0) {
      const minLead = Math.min(...metricsEntries.map(e => e.supplier.metrics!.avgLeadTimeDays));
      for (const e of entries) {
        e.isFastest = e.supplier.metrics?.avgLeadTimeDays != null && e.supplier.metrics.avgLeadTimeDays === minLead;
      }
    }

    // High Reliability (top tier — top relative delivery rate)
    if (reliabilityEntries.length > 0) {
      const maxRate = Math.max(...reliabilityEntries.map(e => e.supplier.metrics!.onTimeDeliveryRate));
      for (const e of entries) {
        e.isHighlyReliable = e.supplier.metrics?.onTimeDeliveryRate != null && e.supplier.metrics.onTimeDeliveryRate === maxRate;
      }
    }

    // Full Shortfall Coverage
    if (shortfall > 0) {
      for (const e of entries) {
        e.isFullCoverage = e.quantityPromised != null && e.quantityPromised >= shortfall;
      }
    }

    // --- Top Recommendation (only for non-overstock items with RESPONDED suppliers) ---
    if (!isOverstock) {
      const eligible = entries.filter(e => e.status === 'RESPONDED' && e.price != null && e.price > 0);

      if (eligible.length > 0) {
        if (isEmergency) {
          // Emergency mode: prioritize speed & reliability
          const scored = eligible.map(e => {
            const metrics = e.supplier.metrics;
            const speed = metrics?.avgLeadTimeDays ?? 999;
            const reliability = metrics?.onTimeDeliveryRate ?? 0;
            // Normalize: lower speed is better (invert), higher reliability is better
            return { entry: e, speed, reliability };
          });

          // Sort: fastest first, reliability as tiebreaker
          scored.sort((a, b) => {
            if (a.speed !== b.speed) return a.speed - b.speed;
            return b.reliability - a.reliability;
          });

          const top = scored[0];
          top.entry.isTopRecommended = true;
          top.entry.recommendationLabel = '✦ Recommended: Fastest Delivery & Reliability';
        } else {
          // Routine mode: prioritize lowest cost, reliability as tiebreaker
          const scored = eligible.map(e => {
            const price = e.price!;
            const reliability = e.supplier.metrics?.onTimeDeliveryRate ?? 0;
            return { entry: e, price, reliability };
          });

          scored.sort((a, b) => {
            // Within 2-3% price range, prefer higher reliability
            const priceDiffPct = Math.abs(a.price - b.price) / Math.min(a.price, b.price) * 100;
            if (priceDiffPct <= 3) {
              return b.reliability - a.reliability;
            }
            return a.price - b.price;
          });

          const top = scored[0];
          top.entry.isTopRecommended = true;
          top.entry.recommendationLabel = '✦ Recommended: Lowest Cost';
        }
      }
    }

    // Sort entries: Top recommended first, RESPONDED next, then CONTACTED, then NOT_CONTACTED
    entries.sort((a, b) => {
      if (a.isTopRecommended && !b.isTopRecommended) return -1;
      if (!a.isTopRecommended && b.isTopRecommended) return 1;
      const statusOrder = { RESPONDED: 0, CONTACTED: 1, NOT_CONTACTED: 2 };
      return (statusOrder[a.status] ?? 3) - (statusOrder[b.status] ?? 3);
    });

    this.supplierEntries.set(entries);
  }

  // ── Threshold Recommendations (King's Formula) ────────────────────────────

  private computeThresholdRecommendations(entries: SupplierEntry[]): void {
    const p = this.product();
    if (!p) return;

    // Average daily demand
    const totalNext4WkDemand = p.totalNext4WkDemand ?? 0;
    const avgDailyDemand = totalNext4WkDemand / 28;

    // σd (demand variability from forecast quantiles)
    const p10 = p.demandP10 ?? 0;
    const p90 = p.demandP90 ?? 0;
    // Convert weekly quantiles to daily: divide by 7, then compute σ
    // But P10 and P90 are 4-week totals, so daily P10 = p10/28, daily P90 = p90/28
    const dailyP10 = p10 / 28;
    const dailyP90 = p90 / 28;
    const sigmaD = (dailyP90 - dailyP10) / (2 * 1.2816); // Using Z for 90th percentile ≈ 1.2816

    // Find recommended supplier for lead time data
    const topSupplier = entries.find(e => e.isTopRecommended);
    const metricsSupplier = topSupplier?.supplier.metrics
      ?? entries.find(e => e.supplier.metrics?.avgLeadTimeDays != null)?.supplier.metrics;

    const avgLeadTime = metricsSupplier?.avgLeadTimeDays ?? 7; // fallback 7 days
    // σL: approximate from avgLeadTimeDeviationDays (MAD × 1.2533 ≈ σ)
    const sigmaL = (metricsSupplier?.avgLeadTimeDeviationDays ?? 0) * 1.2533;

    // King's Safety Stock formula
    const Z = 1.645; // 95% cycle service level
    const safetyStock = Z * Math.sqrt(
      (avgLeadTime * sigmaD * sigmaD) + (avgDailyDemand * avgDailyDemand * sigmaL * sigmaL)
    );

    const currentBuffer = this.bufferStock();

    // Critical Stock Level = Safety Stock + Buffer Stock
    const recCritical = Math.ceil(safetyStock) + currentBuffer;
    this.recCriticalLevel.set(recCritical);

    // Lead Time Demand
    const ltd = avgDailyDemand * avgLeadTime;
    // Low Stock Level (ROP) = LTD + Critical Stock Level
    const recLow = Math.ceil(ltd) + recCritical;
    this.recLowStockLevel.set(recLow);
  }

  // ── Actions ───────────────────────────────────────────────────────────────

  applyRecommendedLowStock(): void {
    const rec = this.recLowStockLevel();
    if (rec != null) {
      this.lowStockLevel.set(rec);
      this.appliedLowStockRec.set(true);
    }
  }

  applyRecommendedCritical(): void {
    const rec = this.recCriticalLevel();
    if (rec != null) {
      this.criticalLevel.set(rec);
      this.appliedCriticalRec.set(true);
    }
  }

  saveLevels(): void {
    const p = this.product();
    if (!p) return;

    this.isSavingLevels.set(true);

    this.salesApi
      .updateStockLevels({
        skuId: p.skuId,
        storeId: p.storeId,
        criticalLevel: this.criticalLevel(),
        lowStockLevel: this.lowStockLevel(),
        bufferStock: this.bufferStock(),
      })
      .pipe(finalize(() => this.isSavingLevels.set(false)))
      .subscribe({
        next: () => {
          if (p) {
            p.criticalLevel = this.criticalLevel();
            p.lowStockLevel = this.lowStockLevel();
            p.bufferStock = this.bufferStock();
          }
          this.messageService.add({
            severity: 'success',
            summary: 'Thresholds Updated',
            detail: `Stock levels for ${p.variantName || p.skuId} saved successfully.`,
            life: 3500,
          });
          this.stockLevelsUpdated.emit({
            skuId: p.skuId,
            storeId: p.storeId,
            criticalLevel: this.criticalLevel(),
            lowStockLevel: this.lowStockLevel(),
            bufferStock: this.bufferStock(),
          });
        },
        error: err => {
          console.error('Failed to save stock levels:', err);
          this.messageService.add({
            severity: 'error',
            summary: 'Save Failed',
            detail: 'Could not update stock levels. Please try again.',
            life: 4000,
          });
        },
      });
  }

  // ── Supplier commitment inline edit ────────────────────────────────────────

  onStartEditCommitment(entry: SupplierEntry): void {
    entry.isEditing = true;
    entry.editPrice = entry.price;
    entry.editQuantityPromised = entry.quantityPromised;
  }

  onCancelEditCommitment(entry: SupplierEntry): void {
    entry.isEditing = false;
    // Restore original status from the map
    const orig = this.originalMap.get(entry.supplier.id);
    if (orig) {
      entry.status = orig.status;
    }
    entry.editPrice = entry.price;
    entry.editQuantityPromised = entry.quantityPromised;
  }

  onCommitmentFieldChange(entry: SupplierEntry): void {
    const hasPrice = entry.editPrice !== null && entry.editPrice !== undefined && entry.editPrice > 0;
    const hasQty = entry.editQuantityPromised !== null && entry.editQuantityPromised !== undefined && entry.editQuantityPromised > 0;

    if (hasPrice && hasQty) {
      entry.status = 'RESPONDED';
    } else if (hasPrice || hasQty) {
      entry.status = 'CONTACTED';
    } else {
      entry.status = 'NOT_CONTACTED';
    }
  }

  // ── Supplier commitment inline save ───────────────────────────────────────

  onSaveSupplierCommitment(entry: SupplierEntry): void {
    const p = this.product();
    const varId = p?.variationId;
    if (!varId) return;

    this.savingCommitmentSupplierId.set(entry.supplier.id);

    // Apply edit values to the entry
    entry.price = entry.editPrice;
    entry.quantityPromised = entry.editQuantityPromised;

    const payload: UpdateSupplierStocksRequestRaw = {
      commitments: [
        {
          supplier_id: entry.supplier.id,
          status: entry.status,
          quantity_promised: entry.quantityPromised,
          price: entry.price,
        },
      ],
    };

    this.supplierApi
      .saveSupplierStocks(varId, payload)
      .subscribe({
        next: () => {
          this.savingCommitmentSupplierId.set(null);
          entry.isEditing = false;
          entry.updatedAt = new Date().toISOString();
          this.originalMap.set(entry.supplier.id, {
            status: entry.status,
            quantityPromised: entry.quantityPromised,
            price: entry.price,
          });

          this.computeRanking([...this.supplierEntries()]);

          this.messageService.add({
            severity: 'success',
            summary: 'Commitment Saved',
            detail: `Supplier commitment for ${entry.supplier.name} updated.`,
            life: 3000,
          });
        },
        error: () => {
          this.savingCommitmentSupplierId.set(null);
          this.messageService.add({
            severity: 'error',
            summary: 'Save Failed',
            detail: 'Could not save supplier commitment.',
            life: 4000,
          });
        },
      });
  }

  isEntryChanged(entry: SupplierEntry): boolean {
    const orig = this.originalMap.get(entry.supplier.id);
    if (!orig) return entry.editPrice != null || entry.editQuantityPromised != null;
    return (
      orig.price !== entry.editPrice ||
      orig.quantityPromised !== entry.editQuantityPromised
    );
  }

  // ── PO Redirection ────────────────────────────────────────────────────────

  navigateToPO(entry: SupplierEntry): void {
    const p = this.product();
    if (!p) return;

    const shortfall = this.calculateOrderQuantity(entry);
    const poType = this.getPoType();

    this.visible.set(false);
    this.router.navigate(['/purchase-orders/create'], {
      queryParams: {
        warehouse_id: this.warehouseId() || p.storeId || undefined,
        variation_id: p.variationId || undefined,
        supplier_id: entry.supplier.id,
        unit_price: entry.price != null ? entry.price : undefined,
        shortfall,
        po_type: poType,
      },
    });
  }

  navigateToAddSupplier(): void {
    this.visible.set(false);
    this.router.navigate(['/suppliers/create']);
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  getStatusLabel(status: SupplierContactStatus): string {
    switch (status) {
      case 'RESPONDED': return 'Responded';
      case 'CONTACTED': return 'Contacted';
      default: return 'Not Contacted';
    }
  }

  getStatusSeverity(status: SupplierContactStatus): 'secondary' | 'warn' | 'success' {
    switch (status) {
      case 'RESPONDED': return 'success';
      case 'CONTACTED': return 'warn';
      default: return 'secondary';
    }
  }

  getSupplierContactInfo(supplier: Supplier): string | null {
    const parts: string[] = [];

    if (supplier.address) {
      const addr = [
        supplier.address.addressLine,
        supplier.address.cityMunicipality,
        supplier.address.province,
      ]
        .filter(Boolean)
        .join(', ');
      if (addr) parts.push(addr);
    }

    if (supplier.phoneNumber) {
      parts.push(supplier.phoneNumber);
    }

    if (supplier.email) {
      parts.push(supplier.email);
    }

    return parts.length > 0 ? parts.join(' • ') : null;
  }

  getSupplierAddress(supplier: Supplier): string {
    const a = supplier.address;
    if (!a) return '—';
    const parts = [a.cityMunicipality, a.province].filter(Boolean).join(', ');
    return parts || '—';
  }

  getAvailableOnHand(): number {
    const p = this.product();
    return p?.onHandStock ?? 0;
  }

  getReservedStock(): number {
    const p = this.product();
    return p?.reservedStock ?? 0;
  }

  getTotalOnOrder(): number {
    const p = this.product();
    return p?.onOrderStock ?? 0;
  }

  getNext4WkForecast(): number {
    const p = this.product();
    return p?.totalNext4WkDemand ?? 0;
  }

  getRiskContextLabel(): string {
    const p = this.product();
    if (!p) return '';
    const risk = p.riskStatus;
    if (risk === 'Critical' || risk === 'High Risk') {
      return `Evaluated based on current risk tier (${risk} → Speed & Reliability prioritized).`;
    }
    if (risk === 'Overstock') {
      return 'Overstock detected — no proactive reorder recommendation. Suppliers listed for reference.';
    }
    return `Evaluated based on current risk tier (${risk} → Cost Efficiency prioritized).`;
  }

  private calculateRawShortfall(): number {
    const p = this.product() as ProductPerformanceWithTrend & { reserved?: number };
    if (!p) return 0;
    const netAvailable = (p.onHandStock ?? 0) + (p.onOrderStock ?? 0) - (p.reserved ?? 0);
    const low = this.lowStockLevel();
    const deficit = low - netAvailable;
    return deficit > 0 ? deficit : 0;
  }

  private calculateOrderQuantity(entry: SupplierEntry): number {
    // Priority: Promised Stock → Buffered Shortfall → Fallback 1
    if (entry.quantityPromised && entry.quantityPromised > 0) {
      return entry.quantityPromised;
    }
    const rawShortfall = this.calculateRawShortfall();
    if (rawShortfall > 0) {
      return Math.ceil(1.645 * rawShortfall);
    }
    return 1;
  }

  private getPoType(): 'BACKORDER' | 'GENERAL_PURCHASE' {
    const p = this.product();
    if (!p) return 'GENERAL_PURCHASE';
    if (p.riskStatus === 'Critical' || p.riskStatus === 'High Risk') return 'BACKORDER';
    return 'GENERAL_PURCHASE';
  }

  formatCurrency(val: number | null | undefined): string {
    if (val === null || val === undefined || isNaN(val)) return '—';
    return `₱${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  // ── Scorecard display helpers ──────────────────────────────────────────────

  getLeadTimeDisplay(entry: SupplierEntry): string {
    const days = entry.supplier.metrics?.avgLeadTimeDays;
    return days !== null && days !== undefined && !isNaN(days) ? `${days.toFixed(1)} days` : '—';
  }

  getLeadTimeRange(entry: SupplierEntry): string {
    const m = entry.supplier.metrics;
    if (!m || m.minLeadTimeDays == null) return '';
    return `Min: ${m.minLeadTimeDays.toFixed(0)}d • Max: ${m.maxLeadTimeDays.toFixed(0)}d`;
  }

  getDeviationDisplay(entry: SupplierEntry): string {
    const dev = entry.supplier.metrics?.avgLeadTimeDeviationDays;
    if (dev === null || dev === undefined) return '—';
    if (dev === 0) return 'On schedule';
    return dev > 0 ? `+${dev.toFixed(1)} days late` : `${dev.toFixed(1)} days early`;
  }

  getDeviationClass(entry: SupplierEntry): string {
    const dev = entry.supplier.metrics?.avgLeadTimeDeviationDays;
    if (dev === null || dev === undefined || dev === 0) return '';
    return dev > 0 ? 'text-warning' : 'text-success';
  }

  getMaxDelayDisplay(entry: SupplierEntry): string {
    const m = entry.supplier.metrics;
    if (!m || m.maxDelayDays == null) return '';
    return `Max delay: +${m.maxDelayDays.toFixed(1)}d`;
  }

  getOnTimeRateDisplay(entry: SupplierEntry): string {
    const rate = entry.supplier.metrics?.onTimeDeliveryRate;
    return rate !== null && rate !== undefined && !isNaN(rate) ? `${rate.toFixed(1)}%` : '—';
  }

  getOnTimeRateClass(entry: SupplierEntry): string {
    const rate = entry.supplier.metrics?.onTimeDeliveryRate;
    if (rate === null || rate === undefined) return '';
    if (rate >= 90) return 'text-success';
    if (rate >= 75) return 'text-warning';
    return 'text-danger';
  }

  getOnTimeDetail(entry: SupplierEntry): string {
    const m = entry.supplier.metrics;
    if (!m) return '';
    return `${m.onTimeOrdersCount ?? 0} of ${m.completedOrdersCount ?? 0} on time`;
  }

  getQualityDisplay(entry: SupplierEntry): string {
    const rate = entry.supplier.metrics?.acceptedQualityRate;
    return rate !== null && rate !== undefined && !isNaN(rate) ? `${rate.toFixed(1)}% Accepted` : '—';
  }

  getQualityClass(entry: SupplierEntry): string {
    const rate = entry.supplier.metrics?.acceptedQualityRate;
    if (rate === null || rate === undefined) return '';
    if (rate >= 98) return 'text-success';
    if (rate >= 90) return 'text-warning';
    return 'text-danger';
  }

  getQualityDetail(entry: SupplierEntry): string {
    const m = entry.supplier.metrics;
    if (!m) return '';
    return `${(m.goodUnitsCount ?? 0).toLocaleString()} of ${(m.totalExpectedUnits ?? 0).toLocaleString()} good units`;
  }

  getScorecardSubtitle(entry: SupplierEntry): string {
    const m = entry.supplier.metrics;
    if (!m || !m.completedOrdersCount) return 'No completed orders on record';
    return `Evaluated across ${m.completedOrdersCount} completed orders • ${(m.totalExpectedUnits ?? 0).toLocaleString()} units`;
  }

  getAbcxyzClass(abcxyz?: string): string {
    return abcxyz ? `abcxyz-${abcxyz.toLowerCase()}` : 'abcxyz-unknown';
  }
}

