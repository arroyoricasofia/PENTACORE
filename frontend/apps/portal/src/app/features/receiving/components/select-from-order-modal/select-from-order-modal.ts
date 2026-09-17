import {
  Component,
  EventEmitter,
  Input,
  Output,
  OnChanges,
  SimpleChanges,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { CheckboxModule } from 'primeng/checkbox';
import { InputTextModule } from 'primeng/inputtext';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { TagModule } from 'primeng/tag';
import { ReceivingType, SupplyType } from '@pentacore/models';

export interface OrderModalItem {
  id: string;
  variationId: number;
  productName: string;
  variant: string;
  sku: string;
  unit: string;
  amount: number;
  good?: number;
  supplyType: SupplyType;
  receivingType?: ReceivingType;
  selected?: boolean;
  isAlreadyAdded?: boolean;
}

@Component({
  selector: 'app-select-from-order-modal',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    DialogModule,
    CheckboxModule,
    InputTextModule,
    InputGroupModule,
    InputGroupAddonModule,
    TagModule,
  ],
  templateUrl: './select-from-order-modal.html',
  styleUrl: './select-from-order-modal.scss',
})
export class SelectFromOrderModal implements OnChanges {
  @Input() visible = false;
  @Input() orderItems: OrderModalItem[] = [];
  @Input() alreadySelectedVariationIds: number[] = [];
  @Input() isTransferOrder = false;

  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() itemsSelected = new EventEmitter<OrderModalItem[]>();

  readonly ReceivingType = ReceivingType;
  readonly SupplyType = SupplyType;

  searchQuery = '';
  allItems: OrderModalItem[] = [];
  filteredItems: OrderModalItem[] = [];
  allSelected = false;
  selectedCount = 0;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible']) {
      if (this.visible) {
        this.resetModal();
      }
    } else if (changes['orderItems'] || changes['alreadySelectedVariationIds']) {
      this.syncItems(false);
    }
  }

  resetModal(): void {
    this.searchQuery = '';
    this.syncItems(true);
  }

  private syncItems(resetSelection = false): void {
    const alreadySet = new Set(this.alreadySelectedVariationIds || []);
    const prevSelectedIds = new Set(
      resetSelection ? [] : this.allItems.filter(i => i.selected).map(i => i.variationId)
    );
    this.allItems = (this.orderItems || []).map(item => ({
      ...item,
      selected: !alreadySet.has(item.variationId) && prevSelectedIds.has(item.variationId),
      isAlreadyAdded: alreadySet.has(item.variationId),
    }));
    this.applyFilters();
    this.updateCount();
  }

  onSearch(): void {
    this.applyFilters();
  }

  onSearchClear(): void {
    this.searchQuery = '';
    this.applyFilters();
  }

  applyFilters(): void {
    const q = this.searchQuery.trim().toLowerCase();
    if (!q) {
      this.filteredItems = [...this.allItems];
    } else {
      this.filteredItems = this.allItems.filter(
        item =>
          item.productName.toLowerCase().includes(q) ||
          item.variant.toLowerCase().includes(q) ||
          item.sku.toLowerCase().includes(q)
      );
    }
    this.updateSelectAll();
  }

  toggleItem(item: OrderModalItem): void {
    if (item.isAlreadyAdded) return;
    item.selected = !item.selected;
    this.onItemSelect();
  }

  onItemSelect(): void {
    this.updateCount();
    this.updateSelectAll();
  }

  toggleSelectAll(checked: boolean | undefined): void {
    const isChecked = !!checked;
    this.allSelected = isChecked;
    this.filteredItems.forEach(item => {
      if (!item.isAlreadyAdded) {
        item.selected = isChecked;
      }
    });
    this.updateCount();
  }

  updateCount(): void {
    this.selectedCount = this.allItems.filter(i => i.selected && !i.isAlreadyAdded).length;
  }

  updateSelectAll(): void {
    const selectable = this.filteredItems.filter(i => !i.isAlreadyAdded);
    this.allSelected = selectable.length > 0 && selectable.every(i => i.selected);
  }

  getSupplyTypeLabel(type: SupplyType): string {
    switch (type) {
      case SupplyType.SEMI_DAMAGED:
        return 'Semi-Damaged';
      case SupplyType.DAMAGED:
        return 'Damaged';
      case SupplyType.GOOD:
      default:
        return 'Good Stock';
    }
  }

  onAddSelected(): void {
    const selected = this.allItems.filter(i => i.selected && !i.isAlreadyAdded);
    this.itemsSelected.emit(selected);
    this.visibleChange.emit(false);
  }

  onCancel(): void {
    this.visibleChange.emit(false);
  }
}
