import { CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import {
  AttributeValue,
  RefundRequestItem,
  RefundRequestStatus,
  Warehouse,
} from '@pentacore/models';
import { getImageUrl } from '../../../../core/services/get-image-url';
import { ImageModule } from 'primeng/image';

import { ReturnsContainerPage } from '../returns-container-page/returns-container-page';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-returns-details-page',
  standalone: true,
  imports: [CommonModule, RouterLink, ImageModule],
  templateUrl: './returns-details-page.html',
  styleUrl: './returns-details-page.scss',
})
export class ReturnsDetailsPage implements OnInit {
  private titleService = inject(Title);
  public parent = inject(ReturnsContainerPage);
  protected brandThemeService = inject(BrandThemeService);
  // Re-map the signal for easier access in template
  refundRequest = this.parent.refundRequest;
  protected getImageUrl = getImageUrl;

  ngOnInit() {
    this.titleService.setTitle(`Return Details | ${this.brandThemeService.companyName()}`);
  }

  getFormattedRequestId(id: number): string {
    return `REQ-${String(id).padStart(3, '0')}`;
  }

  getWarehouseAddress(warehouse: Warehouse | null | undefined): string {
    if (!warehouse || !warehouse.address) return 'N/A';
    const addr = warehouse.address;
    return `${addr.addressLine}, ${addr.cityMunicipality}, ${addr.province}, ${addr.country?.name || ''}`;
  }

  getStatusClass(status: RefundRequestStatus): string {
    const map: Record<string, string> = {
      [RefundRequestStatus.PENDING]: 'ongoing',
      [RefundRequestStatus.UNDER_REVIEW]: 'ongoing',
      [RefundRequestStatus.AWAITING_RETURN]: 'ongoing',
      [RefundRequestStatus.AWAITING_PAYOUT]: 'ongoing',
      [RefundRequestStatus.APPROVED]: 'approved',
      [RefundRequestStatus.REJECTED]: 'rejected',
      [RefundRequestStatus.COMPLETED]: 'approved',
      [RefundRequestStatus.CANCELLED]: 'cancelled',
      [RefundRequestStatus.EXPIRED]: 'cancelled',
    };
    return map[status] || 'ongoing';
  }

  formatStatus(status: string): string {
    if (!status) return '';
    return status
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.toLowerCase().slice(1))
      .join(' ');
  }

  getVariantString(item: RefundRequestItem): string {
    const variation = item.orderItem?.variation;
    if (!variation) return 'Default';
    if (variation.name) return variation.name;
    if (variation.attributeValues && variation.attributeValues.length > 0) {
      return variation.attributeValues.map((av: AttributeValue) => av.value).join(', ');
    }
    return variation.sku || 'Default';
  }
}
