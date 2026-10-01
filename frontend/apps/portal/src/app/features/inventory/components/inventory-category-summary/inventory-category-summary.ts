import { Component, EventEmitter, inject, input, Output } from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { BadgeModule } from 'primeng/badge';
import { SkeletonModule } from 'primeng/skeleton';
import { TooltipModule } from 'primeng/tooltip';
import { InventoryStore } from '../../store/inventory.store';

@Component({
  selector: 'app-inventory-category-summary',
  standalone: true,
  imports: [CommonModule, DecimalPipe, BadgeModule, SkeletonModule, TooltipModule],
  templateUrl: './inventory-category-summary.html',
  styleUrls: ['./inventory-category-summary.scss'],
})
export class InventoryCategorySummary {
  protected store = inject(InventoryStore);

  selectedCategoryId = input<number | null>(null);

  @Output() categorySelect = new EventEmitter<number | null>();

  isCategorySelected(catId: number | null): boolean {
    const currentCatId = this.store.category();
    if (catId === null) {
      return currentCatId === null && this.selectedCategoryId() === null;
    }
    return currentCatId === catId || this.selectedCategoryId() === catId;
  }

  onCardClick(catId: number | null): void {
    this.categorySelect.emit(catId);
  }
}
