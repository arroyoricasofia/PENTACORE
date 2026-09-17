import { Component, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Address, CustomerOrder } from '@pentacore/models';

@Component({
  selector: 'app-order-info-card',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './order-info-card.html',
  styleUrl: './order-info-card.scss',
})
export class OrderInfoCardComponent {
  order = input.required<CustomerOrder>();
  isPickupOrder = input<boolean>(false);
  totalReleasedQuantity = input<number>(0);
  totalOrderedQuantity = input<number>(0);
  totalRemainingQuantity = input<number>(0);
  releasePercentage = input<number>(0);
  timeline = input<{ label: string; value: string }[]>([]);

  formatAddress(addr: Address | Record<string, unknown> | string | null | undefined): string {
    if (!addr) return '';
    if (typeof addr === 'string') return addr;
    const raw = addr as unknown as Record<string, unknown>;
    const parts: string[] = [];
    const street = (raw['street'] as string | undefined)?.trim?.() || (raw['street'] as string | undefined);
    const rawLine = (raw['addressLine'] || raw['address_line']) as string | undefined;
    const addressLine = rawLine?.trim?.() || rawLine;
    const barangay = (raw['barangay'] as string | undefined)?.trim?.() || (raw['barangay'] as string | undefined);
    const rawCity = (raw['cityMunicipality'] || raw['city_municipality']) as string | undefined;
    const city = rawCity?.trim?.() || rawCity;
    const province = (raw['province'] as string | undefined)?.trim?.() || (raw['province'] as string | undefined);
    const postal = ((raw['postalCode'] || raw['postal_code']) as string | number | undefined)?.toString?.().trim?.() || (raw['postalCode'] as string | undefined);
    const country = (raw['country'] as { name?: string } | undefined)?.name || (raw['country_name'] as string | undefined) || 'Philippines';

    if (street) parts.push(street);
    if (addressLine && (!street || !addressLine.toLowerCase().includes(street.toLowerCase()))) {
      parts.push(addressLine);
    }
    if (barangay) parts.push(barangay.toLowerCase().startsWith('brgy') ? barangay : `Brgy. ${barangay}`);
    if (city) parts.push(city);
    if (province && (!city || !city.toLowerCase().includes(province.toLowerCase()))) {
      parts.push(province);
    }
    if (postal) parts.push(String(postal));
    if (country) parts.push(country);

    return parts.filter(Boolean).join(', ');
  }
}
