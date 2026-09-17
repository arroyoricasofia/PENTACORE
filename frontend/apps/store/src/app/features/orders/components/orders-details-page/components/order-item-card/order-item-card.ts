import { Component, input } from '@angular/core';
import { CommonModule, CurrencyPipe } from '@angular/common';
import { CustomerOrderItem } from '@pentacore/models';
import { getImageUrl } from '../../../../../../core/services/get-image-url';
import { FormatMeasurementPipe } from '../../../../../../shared/pipes/format-measurement.pipe';

@Component({
  selector: 'app-order-item-card',
  standalone: true,
  imports: [CommonModule, CurrencyPipe, FormatMeasurementPipe],
  templateUrl: './order-item-card.html',
  styleUrl: './order-item-card.scss',
})
export class OrderItemCardComponent {
  item = input.required<CustomerOrderItem>();
  isPickupOrder = input<boolean>(false);
  totalReleasedQuantity = input<number>(0);

  getItemImage(item: CustomerOrderItem): string {
    const path =
      item.variation?.image?.url ||
      item.variation?.product?.thumbnail?.url ||
      item.variation?.product?.images?.[0]?.url;
    return getImageUrl(path);
  }

  getItemUnitPrice(item: CustomerOrderItem): number {
    if (item.unitPrice != null && !isNaN(Number(item.unitPrice))) {
      return Number(item.unitPrice);
    }
    const varObj = item.variation as Record<string, unknown> | null;
    return Number(item.variation?.srp) || Number(varObj?.['price']) || 0;
  }

  getItemTotalPrice(item: CustomerOrderItem): number {
    if (item.totalAmount != null && !isNaN(Number(item.totalAmount))) {
      return Number(item.totalAmount);
    }
    if (item.subtotal != null && !isNaN(Number(item.subtotal))) {
      return Number(item.subtotal);
    }
    return this.getItemUnitPrice(item) * (Number(item.quantity) || 1);
  }

  getVariationLabel(item: CustomerOrderItem): string | null {
    if (item.variation?.name?.trim()) {
      return item.variation.name;
    }
    if (item.variation?.attributeValues && item.variation.attributeValues.length > 0) {
      return item.variation.attributeValues
        .map(av => (av.attribute?.name ? `${av.attribute.name}: ${av.value}` : av.value))
        .join(' · ');
    }
    return null;
  }

  getItemReleasedQty(item: CustomerOrderItem): number {
    return Number(item.releasedQuantity) || 0;
  }

  getItemRemainingQty(item: CustomerOrderItem): number {
    return Math.max(0, (Number(item.quantity) || 0) - this.getItemReleasedQty(item));
  }

  isItemPartiallyReleased(item: CustomerOrderItem): boolean {
    const released = this.getItemReleasedQty(item);
    const qty = Number(item.quantity) || 0;
    return released > 0 && released < qty;
  }

  isItemFullyReleased(item: CustomerOrderItem): boolean {
    const released = this.getItemReleasedQty(item);
    const qty = Number(item.quantity) || 0;
    return qty > 0 && released >= qty;
  }
}
