import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Component, computed, inject, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { SkeletonModule } from 'primeng/skeleton';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { TooltipModule } from 'primeng/tooltip';
import { Address } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import { UserApi } from '../../../user/services/user-api/user-api';

@Component({
  selector: 'app-addresses-page',
  standalone: true,
  imports: [CommonModule, ButtonModule, SkeletonModule, ConfirmDialogModule, TooltipModule],
  templateUrl: './addresses-page.html',
  styleUrl: './addresses-page.scss',
})
export class AddressesPage implements OnInit {
  private titleService = inject(Title);
  private router = inject(Router);
  private authService = inject(AuthService);
  private userApi = inject(UserApi);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);
  private platformId = inject(PLATFORM_ID);
  protected brandThemeService = inject(BrandThemeService);

  user = this.authService.currentUser;
  loading = signal(true);
  actionLoading = signal(false);
  addresses = signal<Address[]>([]);

  defaultShippingAddressId = computed(
    () => this.user()?.customerProfile?.defaultShippingAddressId ?? null
  );
  defaultBillingAddressId = computed(
    () => this.user()?.customerProfile?.defaultBillingAddressId ?? null
  );

  ngOnInit(): void {
    this.titleService.setTitle(`Address Book | ${this.brandThemeService.companyName()}`);
    if (isPlatformBrowser(this.platformId)) {
      this.loadAddresses();
    }
  }

  loadAddresses(): void {
    const u = this.user();
    if (!u) {
      this.loading.set(false);
      return;
    }

    this.loading.set(true);
    this.userApi.getAddresses(u.id).subscribe({
      next: data => {
        this.addresses.set(data || []);
        this.loading.set(false);
      },
      error: err => {
        console.error('[AddressesPage] Failed to load addresses:', err);
        this.loading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Unable to load your address book.',
        });
      },
    });
  }

  onAddNew(): void {
    this.router.navigate(['/account/user/addresses/create']);
  }

  onEdit(addressId: string): void {
    this.router.navigate(['/account/user/addresses', addressId]);
  }

  onBackToProfile(): void {
    this.router.navigate(['/account/user']);
  }

  onSetDefaultShipping(addressId: string): void {
    const u = this.user();
    if (!u) return;

    this.actionLoading.set(true);
    this.userApi.setDefaultShippingAddress(u.id, addressId).subscribe({
      next: () => {
        this.authService.checkAuth().subscribe();
        this.actionLoading.set(false);
        this.messageService.add({
          severity: 'success',
          summary: 'Updated',
          detail: 'Default shipping address updated successfully.',
        });
      },
      error: err => {
        console.error('[AddressesPage] Failed to set default shipping:', err);
        this.actionLoading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to set default shipping address.',
        });
      },
    });
  }

  onSetDefaultBilling(addressId: string): void {
    const u = this.user();
    if (!u) return;

    this.actionLoading.set(true);
    this.userApi.setDefaultBillingAddress(u.id, addressId).subscribe({
      next: () => {
        this.authService.checkAuth().subscribe();
        this.actionLoading.set(false);
        this.messageService.add({
          severity: 'success',
          summary: 'Updated',
          detail: 'Default billing address updated successfully.',
        });
      },
      error: err => {
        console.error('[AddressesPage] Failed to set default billing:', err);
        this.actionLoading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to set default billing address.',
        });
      },
    });
  }

  onDelete(address: Address): void {
    const u = this.user();
    if (!u) return;

    this.confirmationService.confirm({
      message: 'Are you sure you want to delete this address from your address book?',
      header: 'Delete Address',
      icon: 'pi pi-trash',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.actionLoading.set(true);
        this.userApi.deleteAddress(u.id, address.id).subscribe({
          next: () => {
            this.authService.checkAuth().subscribe();
            this.addresses.update(list => list.filter(a => a.id !== address.id));
            this.actionLoading.set(false);
            this.messageService.add({
              severity: 'success',
              summary: 'Deleted',
              detail: 'Address deleted successfully.',
            });
          },
          error: err => {
            console.error('[AddressesPage] Failed to delete address:', err);
            this.actionLoading.set(false);
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Failed to delete address.',
            });
          },
        });
      },
    });
  }

  formatAddressDetails(addr: Address): string {
    const parts = [
      addr.cityMunicipality,
      addr.province,
      addr.country?.name || 'Philippines',
    ].filter(Boolean);
    return parts.join(', ');
  }
}
