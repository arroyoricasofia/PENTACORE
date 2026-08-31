import { Component, inject, model } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DialogModule } from 'primeng/dialog';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { TooltipModule } from 'primeng/tooltip';
import { ButtonModule } from 'primeng/button';
import { CheckoutStore } from '../../store/checkout.store';
import { DeliveryMethod, WarehouseItemStatus } from '@pentacore/models';

@Component({
  selector: 'app-fulfillment-select-dialogue',
  standalone: true,
  imports: [CommonModule, DialogModule, ProgressSpinnerModule, TooltipModule, ButtonModule],
  templateUrl: './fulfillment-select-dialogue.html',
  styleUrl: './fulfillment-select-dialogue.scss',
})
export class FulfillmentSelectDialogue {
  readonly checkoutStore = inject(CheckoutStore);
  readonly DeliveryMethod = DeliveryMethod;

  visible = model<boolean>(false);

  selectWarehouse(item: ReturnType<typeof this.checkoutStore.warehousesWithStockStatus>[number]) {
    if (item.isUnavailable || item.hasRestrictedItems) {
      return;
    }
    this.checkoutStore.setSelectedWarehouse(item.warehouse);
    this.visible.set(false);
  }

  getWarehouseStatusLabel(
    item: ReturnType<typeof this.checkoutStore.warehousesWithStockStatus>[number]
  ): string {
    if (item.isFullyStocked) return 'In Stock';
    if (item.requiresBackorder && !item.hasRestrictedItems) return 'Backorder Required';
    if (item.hasRestrictedItems && !item.requiresBackorder) return 'Items Not Available Here';
    if (item.hasRestrictedItems) return 'Partial – Items Restricted';
    if (item.isUnavailable) return 'Not Available';
    return 'Partial';
  }

  getWarehouseStatusClass(
    item: ReturnType<typeof this.checkoutStore.warehousesWithStockStatus>[number]
  ): string {
    if (item.isFullyStocked) return 'status-ok';
    if (item.requiresBackorder && !item.hasRestrictedItems) return 'status-backorder';
    if (item.hasRestrictedItems) return 'status-restricted';
    if (item.isUnavailable) return 'status-none';
    return 'status-partial';
  }

  getWarehouseTooltip(
    item: ReturnType<typeof this.checkoutStore.warehousesWithStockStatus>[number]
  ): string {
    if (item.isFullyStocked) return 'All items in your cart are available at this location.';

    const notCarried =
      item.itemDetails?.filter(d => d.itemStatus === WarehouseItemStatus.NOT_CARRIED) ?? [];
    const outOfStock =
      item.itemDetails?.filter(d => d.itemStatus === WarehouseItemStatus.OUT_OF_STOCK) ?? [];

    const parts: string[] = [];
    if (outOfStock.length > 0) {
      parts.push(`${outOfStock.length} item(s) need backorder (out of stock).`);
    }
    if (notCarried.length > 0) {
      parts.push(`${notCarried.length} item(s) are not carried at this location.`);
    }
    return parts.join(' ') || 'Some items cannot be fulfilled here.';
  }
}
