import { Component, inject, model, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { CheckoutStore } from '../../store/checkout.store';
import { Address } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';

@Component({
  selector: 'app-address-select-dialogue',
  standalone: true,
  imports: [CommonModule, DialogModule, ButtonModule, TooltipModule, ProgressSpinnerModule],
  templateUrl: './address-select-dialogue.html',
  styleUrl: './address-select-dialogue.scss',
})
export class AddressSelectDialogue {
  readonly checkoutStore = inject(CheckoutStore);
  private readonly authService = inject(AuthService);

  visible = model<boolean>(false);
  editAddress = output<Address>();
  addNewAddress = output<void>();

  selectAddress(address: Address): void {
    this.checkoutStore.setShippingAddress(address);
    this.visible.set(false);
  }

  isDefault(address: Address): boolean {
    return address.id === this.checkoutStore.customerProfile()?.defaultShippingAddressId;
  }

  setAsDefault(event: Event, address: Address): void {
    event.stopPropagation();
    const userId = this.authService.currentUser()?.id;
    if (userId) {
      this.checkoutStore.setDefaultShippingAddress({ userId, addressId: address.id });
    }
  }

  onEdit(event: Event, address: Address): void {
    event.stopPropagation();
    this.editAddress.emit(address);
  }

  onAddNew(): void {
    this.addNewAddress.emit();
  }

  formatAddressDetails(addr: Address): string {
    const parts: string[] = [];
    if (addr.barangay) parts.push(addr.barangay);
    if (addr.cityMunicipality) parts.push(addr.cityMunicipality);
    if (
      addr.province &&
      (!addr.cityMunicipality || !addr.cityMunicipality.toLowerCase().includes(addr.province.toLowerCase()))
    ) {
      parts.push(addr.province);
    }
    if (addr.postalCode) parts.push(addr.postalCode);
    return parts.filter(Boolean).join(', ');
  }
}
