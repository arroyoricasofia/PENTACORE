import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { DialogModule } from 'primeng/dialog';
import { TreeSelectModule } from 'primeng/treeselect';
import { FloatLabelModule } from 'primeng/floatlabel';
import { TreeNode } from 'primeng/api';
import { CommonModule } from '@angular/common';
import { CheckboxModule } from 'primeng/checkbox';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';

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
export class InventoryFilterModal implements OnInit {
  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() filterApplied = new EventEmitter<{ categories: TreeNode[]; statuses: Status[] }>();

  categories: TreeNode[] = [];
  selectedCategories: [] = [];
  selectedStatuses: [] = [];
  statuses: Status[] | undefined;

  onDialogVisibleChange(val: boolean) {
    this.visibleChange.emit(val);
  }

  ngOnInit() {
    this.categories = [
      {
        key: '0',
        label: 'Category 1',
        children: [
          {
            key: '0-0',
            label: 'Subcategory 1-1',
          },
          {
            key: '0-1',
            label: 'Subcategory 1-2',
          },
        ],
      },
      {
        key: '1',
        label: 'Category 2',
        children: [
          {
            key: '1-0',
            label: 'Subcategory 2-1',
          },
          {
            key: '1-1',
            label: 'Subcategory 2-2',
          },
        ],
      },
    ];

    this.statuses = [
      { key: 'in-stock', name: 'In Stock' },
      { key: 'low-stock', name: 'Low Stock' },
      { key: 'out-of-stock', name: 'Out of Stock' },
      { key: 'unavailable', name: 'Unavailable' },
    ];
  }

  applyFilter() {
    this.filterApplied.emit({
      categories: this.selectedCategories,
      statuses: this.selectedStatuses,
    });
    this.visibleChange.emit(false); // close modal on apply
  }

  resetFilter() {
    this.selectedCategories = [];
    this.selectedStatuses = [];
    this.filterApplied.emit({ categories: [], statuses: [] });
  }
}
