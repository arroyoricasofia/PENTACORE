import { Component, input, output } from '@angular/core';
import { CommonModule, CurrencyPipe } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { Address, CustomerOrder } from '@pentacore/models';

@Component({
  selector: 'app-order-summary-card',
  standalone: true,
  imports: [CommonModule, ButtonModule, CurrencyPipe],
  templateUrl: './order-summary-card.html',
  styleUrl: './order-summary-card.scss',
})
export class OrderSummaryCardComponent {
  order = input.required<CustomerOrder>();
  totalAmount = input<number>(0);
  showPreReceiptCancel = input<boolean>(false);
  showRefundReturn = input<boolean>(false);

  requestRefund = output<void>();

  readonly Number = Number;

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

  onRequestRefund(): void {
    this.requestRefund.emit();
  }
}
