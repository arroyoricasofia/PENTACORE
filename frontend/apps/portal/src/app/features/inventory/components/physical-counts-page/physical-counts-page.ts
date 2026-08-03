import { Title } from '@angular/platform-browser';
import { ChangeDetectorRef, Component, inject, input, OnInit, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgClass } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { TableModule } from 'primeng/table';
import { DatePickerModule } from 'primeng/datepicker';
import { InputNumberModule } from 'primeng/inputnumber';
import { Popover, PopoverModule } from 'primeng/popover';
import { SelectModule } from 'primeng/select';
import { TreeSelectModule } from 'primeng/treeselect';
import { AutoCompleteModule, AutoCompleteCompleteEvent } from 'primeng/autocomplete';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

interface StockBreakdown {
  good: number;
  damaged: number;
  semiDamaged: number;
}

interface StockCount {
  sku: string;
  openingStock: number;
  openingCount: number;
  openingBreakdown: StockBreakdown;
  closingStock: number;
  closingCount: number;
  closingBreakdown: StockBreakdown;
  state?: 'accepted' | null;
  openingLocked?: boolean;
  closingLocked?: boolean;
}

@Component({
  selector: 'app-physical-counts-page',
  standalone: true,
  imports: [
    FormsModule,
    NgClass,
    ButtonModule,
    InputGroupModule,
    InputGroupAddonModule,
    TableModule,
    DatePickerModule,
    InputNumberModule,
    PopoverModule,
    SelectModule,
    TreeSelectModule,
    AutoCompleteModule,
  ],
  templateUrl: './physical-counts-page.html',
  styleUrl: './physical-counts-page.scss',
})
export class PhysicalCountsPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);

  private cdr = inject(ChangeDetectorRef);

  // Passed via URL (set by InventoryContainer)
  warehouse_id = input<string | null>(null);

  // ── Data ──────────────────────────────────────────────────────────────
  stockCount: StockCount[] = [];
  filteredStockCount: StockCount[] = [];

  // ── Search ─────────────────────────────────────────────────────────────
  stockSearchQuery = '';
  stockSearchSuggestions: string[] = [];

  // ── Popover state ──────────────────────────────────────────────────────
  @ViewChild('countOp') countOp!: Popover;
  activeCount: StockCount | null = null;

  // ── Category / status filter options (static until API is wired) ───────
  categoryOptions = [
    {
      key: '0',
      label: 'Category 1',
      children: [
        { key: '0-0', label: 'Subcategory 1-1' },
        { key: '0-1', label: 'Subcategory 1-2' },
      ],
    },
    {
      key: '1',
      label: 'Category 2',
      children: [
        { key: '1-0', label: 'Subcategory 2-1' },
        { key: '1-1', label: 'Subcategory 2-2' },
      ],
    },
  ];

  stockStatusOptions = [
    { name: 'In Stock' },
    { name: 'Low Stock' },
    { name: 'Out of Stock' },
    { name: 'Unavailable' },
  ];

  ngOnInit(): void {
    this.titleService.setTitle(`Physical Counts | ${this.brandThemeService.companyName()}`);
    this.stockCount = [
      {
        sku: 'MP01-4X8-OAK-6MM',
        openingStock: 450,
        openingCount: 200,
        openingBreakdown: { good: 198, damaged: 1, semiDamaged: 1 },
        closingStock: 400,
        closingCount: 250,
        closingBreakdown: { good: 250, damaged: 0, semiDamaged: 0 },
      },
    ];
    this.filteredStockCount = [...this.stockCount];
  }

  onStockSearch(event: AutoCompleteCompleteEvent): void {
    const query = event.query.toLowerCase();
    this.stockSearchSuggestions = [
      ...new Set(this.stockCount.filter(s => s.sku.toLowerCase().includes(query)).map(s => s.sku)),
    ];
    this.applyStockSearch();
  }

  applyStockSearch(): void {
    const q = this.stockSearchQuery.toLowerCase();
    this.filteredStockCount = q
      ? this.stockCount.filter(s => s.sku.toLowerCase().includes(q))
      : [...this.stockCount];
  }

  onStockSearchClear(): void {
    this.stockSearchQuery = '';
    this.applyStockSearch();
  }

  formatDiff(diff: number): string {
    return diff > 0 ? `+${diff}` : `${diff}`;
  }

  getDiffClass(diff: number): string {
    if (diff < 0) return 'diff-negative';
    if (diff > 0) return 'diff-positive';
    return 'diff-zero';
  }

  syncOpeningCount(count: StockCount): void {
    count.openingCount =
      (count.openingBreakdown.good ?? 0) +
      (count.openingBreakdown.damaged ?? 0) +
      (count.openingBreakdown.semiDamaged ?? 0);
  }

  syncClosingCount(count: StockCount): void {
    count.closingCount =
      (count.closingBreakdown.good ?? 0) +
      (count.closingBreakdown.damaged ?? 0) +
      (count.closingBreakdown.semiDamaged ?? 0);
  }

  onOpeningCountChange(count: StockCount): void {
    const remainder =
      count.openingCount -
      (count.openingBreakdown.damaged ?? 0) -
      (count.openingBreakdown.semiDamaged ?? 0);
    count.openingBreakdown.good = Math.max(0, remainder);
  }

  onClosingCountChange(count: StockCount): void {
    const remainder =
      count.closingCount -
      (count.closingBreakdown.damaged ?? 0) -
      (count.closingBreakdown.semiDamaged ?? 0);
    count.closingBreakdown.good = Math.max(0, remainder);
  }

  onAccept(count: StockCount): void {
    count.openingLocked = true;
    count.closingLocked = true;
    this.cdr.detectChanges();
  }

  onReject(count: StockCount): void {
    count.openingCount = 0;
    count.openingBreakdown = { good: 0, damaged: 0, semiDamaged: 0 };
    count.closingCount = 0;
    count.closingBreakdown = { good: 0, damaged: 0, semiDamaged: 0 };
  }

  unlockOpening(count: StockCount): void {
    count.openingLocked = false;
    count.closingLocked = true;
    this.cdr.detectChanges();
  }

  unlockClosing(count: StockCount): void {
    count.closingLocked = false;
    count.openingLocked = true;
    this.cdr.detectChanges();
  }

  unlockBoth(count: StockCount): void {
    count.openingLocked = false;
    count.closingLocked = false;
    this.cdr.detectChanges();
  }

  openCountMenu(event: Event, count: StockCount) {
    this.activeCount = count;
    this.countOp.show(event);
  }

  validateAllCounts(): void {
    this.stockCount.forEach(count => {
      count.openingLocked = true;
      count.closingLocked = true;
    });
    this.cdr.detectChanges();
  }
}
