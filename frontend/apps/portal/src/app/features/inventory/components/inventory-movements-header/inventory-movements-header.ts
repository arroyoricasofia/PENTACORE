import { Component, computed, EventEmitter, inject, Output } from '@angular/core';
import { CommonModule, DecimalPipe, DatePipe } from '@angular/common';
import { BadgeModule } from 'primeng/badge';
import { SkeletonModule } from 'primeng/skeleton';
import { TooltipModule } from 'primeng/tooltip';
import { StockMovementStore } from '../../store/stock-movement.store';
import { StockMovementCategoryBreakdownItem } from '@pentacore/models';

@Component({
  selector: 'app-inventory-movements-header',
  standalone: true,
  imports: [CommonModule, DecimalPipe, BadgeModule, SkeletonModule, TooltipModule],
  templateUrl: './inventory-movements-header.html',
  styleUrls: ['./inventory-movements-header.scss'],
})
export class InventoryMovementsHeader {
  protected store = inject(StockMovementStore);

  readonly summary = this.store.summary;
  readonly categoryBreakdown = this.store.categoryBreakdown;
  readonly loading = this.store.loadingSummary;
  readonly collapsed = this.store.summaryCollapsed;

  @Output() categorySelect = new EventEmitter<number | null>();

  readonly timeframeLabel = computed(() => {
    const from = this.store.fromDate();
    const to = this.store.toDate();

    if (!from && !to) {
      return 'Today';
    }

    const datePipe = new DatePipe('en-US');
    if (from && to) {
      const fromFormatted = datePipe.transform(from, 'MMM d, yyyy');
      const toFormatted = datePipe.transform(to, 'MMM d, yyyy');
      return `${fromFormatted} – ${toFormatted}`;
    }
    if (from) {
      return `From ${datePipe.transform(from, 'MMM d, yyyy')}`;
    }
    return `Until ${datePipe.transform(to, 'MMM d, yyyy')}`;
  });

  isCategorySelected(catId: number | null): boolean {
    const currentCatId = this.store.category();
    return currentCatId === catId;
  }

  onCategoryCardClick(item: StockMovementCategoryBreakdownItem): void {
    const currentCat = this.store.category();
    const newCat = currentCat === item.categoryId ? null : item.categoryId;
    this.categorySelect.emit(newCat);
  }
}


