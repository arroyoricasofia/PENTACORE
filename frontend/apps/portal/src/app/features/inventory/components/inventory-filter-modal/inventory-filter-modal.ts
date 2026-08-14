import { Title } from '@angular/platform-browser';
import {
  Component,
  EventEmitter,
  Input,
  OnInit,
  OnChanges,
  SimpleChanges,
  Output,
  inject,
} from '@angular/core';
import { DialogModule } from 'primeng/dialog';
import { TreeSelectModule } from 'primeng/treeselect';
import { FloatLabelModule } from 'primeng/floatlabel';
import { TreeNode } from 'primeng/api';
import { CommonModule } from '@angular/common';
import { CheckboxModule } from 'primeng/checkbox';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';

import { CategoriesStore } from '../../../categories/categories/categories-store';
import { InventoryStatus } from '@pentacore/models';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

interface Status {
  key: string;
  name: string;
}

@Component({
  selector: 'app-inventory-filter-modal',
  imports: [
    DialogModule,
    TreeSelectModule,
    FloatLabelModule,
    CommonModule,
    CheckboxModule,
    FormsModule,
    ButtonModule,
  ],
  templateUrl: './inventory-filter-modal.html',
  styleUrl: './inventory-filter-modal.scss',
})
export class InventoryFilterModal implements OnInit, OnChanges {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);

  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() filterApplied = new EventEmitter<{ category: TreeNode | null; statuses: Status[] }>();

  @Input() activeCategory: string | null = null;
  @Input() activeStatuses: string[] = [];

  protected categoriesStore = inject(CategoriesStore);

  categories = this.categoriesStore.tree;
  selectedCategory: TreeNode | null = null;
  selectedStatuses: Status[] = [];
  statuses: Status[] = [];

  onDialogVisibleChange(val: boolean) {
    this.visibleChange.emit(val);
  }

  ngOnInit() {
    this.titleService.setTitle(`Inventory | ${this.brandThemeService.companyName()}`);
    this.statuses = [
      { key: InventoryStatus.BACKORDER, name: 'Backorder' },
      { key: InventoryStatus.IN_STOCK, name: 'In Stock' },
      { key: InventoryStatus.SLOW_MOVING, name: 'Slow Moving' },
      { key: InventoryStatus.LOW_STOCK, name: 'Low Stock' },
      { key: InventoryStatus.OUT_OF_STOCK, name: 'Out of Stock' },
      { key: InventoryStatus.CRITICAL, name: 'Critical' },
      { key: InventoryStatus.UNAVAILABLE, name: 'Unavailable' },
    ];

    this.syncSelections();
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['activeCategory'] || changes['activeStatuses']) {
      this.syncSelections();
    }
  }

  private syncSelections() {
    // Pre-fill selections when initialized if available
    if (this.activeCategory) {
      this.selectedCategory = this.findCategoryNode(this.activeCategory, this.categories());
    } else {
      this.selectedCategory = null;
    }

    if (this.activeStatuses) {
      this.selectedStatuses = this.statuses.filter(s => this.activeStatuses.includes(s.key));
    } else {
      this.selectedStatuses = [];
    }
  }

  // Helper to recursively find the right node by slug
  private findCategoryNode(slug: string, nodes: TreeNode[]): TreeNode | null {
    for (const node of nodes) {
      if (node.key === slug) return node;
      if (node.children) {
        const found = this.findCategoryNode(slug, node.children);
        if (found) return found;
      }
    }
    return null;
  }

  applyFilter() {
    this.filterApplied.emit({
      category: this.selectedCategory,
      statuses: this.selectedStatuses,
    });
    this.visibleChange.emit(false); // close modal on apply
  }

  resetFilter() {
    this.selectedCategory = null;
    this.selectedStatuses = [];
    this.filterApplied.emit({ category: null, statuses: [] });
  }
}
