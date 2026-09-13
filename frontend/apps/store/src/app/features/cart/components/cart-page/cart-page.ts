import { Component, inject, OnInit } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { SkeletonModule } from 'primeng/skeleton';
import { SelectModule } from 'primeng/select';
import { ConfirmationService, MessageService } from 'primeng/api';
import { CartItem, CartStore } from '@cart-store';
import { AuthService } from '../../../../core/services/auth-service';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import { FormatMeasurementPipe } from '../../../../shared/pipes/format-measurement.pipe';

@Component({
  selector: 'app-cart-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    CheckboxModule,
    SkeletonModule,
    SelectModule,
    FormatMeasurementPipe,
  ],
  templateUrl: './cart-page.html',
  styleUrl: './cart-page.scss',
})
export class CartPage implements OnInit {
  private titleService = inject(Title);
  private location = inject(Location);
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  protected readonly store = inject(CartStore);
  protected readonly authService = inject(AuthService);
  protected readonly brandThemeService = inject(BrandThemeService);

  ngOnInit(): void {
    this.titleService.setTitle(`Shopping Cart | ${this.brandThemeService.companyName()}`);
    this.store.loadItems();
    this.store.ensureDefaultWarehouseSelected();
  }

  getSelectedWarehouseAddress(): string {
    const selectedId = this.store.selectedWarehouseId();
    if (!selectedId) return '';
    const opt = this.store.warehouseOptions().find(o => o.value === selectedId);
    return (opt as { label: string; value: string; address?: string } | undefined)?.address ?? '';
  }

  navigateToPreviousPage() {
    this.location.back();
  }

  onRowClick(item: CartItem, event: Event): void {
    if (this.store.updatingItemIds().includes(item.id) || this.store.isGlobalUpdating()) {
      return;
    }
    const target = event.target as HTMLElement | null;
    if (
      target?.closest('button') ||
      target?.closest('input') ||
      target?.closest('a') ||
      target?.closest('.custom-check') ||
      target?.closest('.qty-bar')
    ) {
      return;
    }
    this.store.toggleCheck(item.id);
  }

  onRowKeydown(item: CartItem, event: Event): void {
    if (this.store.updatingItemIds().includes(item.id) || this.store.isGlobalUpdating()) {
      return;
    }
    const target = event.target as HTMLElement | null;
    if (
      target?.closest('button') ||
      target?.closest('input') ||
      target?.closest('a') ||
      target?.closest('.custom-check') ||
      target?.closest('.qty-bar')
    ) {
      return;
    }
    event.preventDefault();
    this.store.toggleCheck(item.id);
  }

  onDeleteSelected(): void {
    const selectedCount = this.store.selectedCount();
    if (selectedCount === 0 || this.store.isAnythingUpdating()) {
      return;
    }

    this.confirmationService.confirm({
      header: 'Remove Selected Items',
      message: `Remove ${selectedCount} selected item${selectedCount === 1 ? '' : 's'} from your cart?`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Remove',
      rejectLabel: 'Keep Items',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-outlined p-button-secondary',
      accept: () => this.store.deleteSelected(),
    });
  }

  onDecrement(item: CartItem): void {
    if (this.store.updatingItemIds().includes(item.id) || this.store.isGlobalUpdating()) {
      return;
    }

    if (item.quantity > 1) {
      this.store.decrement(item.id);
      return;
    }

    this.confirmationService.confirm({
      header: 'Remove Item',
      message: `Remove ${item.name} from your cart?`,
      icon: 'pi pi-trash',
      acceptLabel: 'Remove',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => this.store.decrement(item.id),
    });
  }

  navigateToCheckout() {
    if (this.store.loading() || this.store.isAnythingUpdating()) {
      return;
    }

    const selectedCount = this.store.selectedCount();
    if (selectedCount === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'No Items Selected',
        detail: 'Select at least one cart item before proceeding to checkout.',
      });
      return;
    }

    if (!this.authService.isLoggedIn()) {
      this.messageService.add({
        severity: 'info',
        summary: 'Login Required for Checkout',
        detail: 'Please log in or sign up to complete your purchase.',
        life: 4000,
      });
      void this.router.navigate(['/auth/login'], { queryParams: { returnUrl: '/checkout' } });
      return;
    }

    this.confirmationService.confirm({
      header: 'Proceed to Checkout',
      message: `Continue to checkout with ${selectedCount} selected item${selectedCount === 1 ? '' : 's'}?`,
      icon: 'pi pi-shopping-cart',
      acceptLabel: 'Proceed',
      rejectLabel: 'Review Cart',
      acceptButtonStyleClass: 'p-button-primary',
      rejectButtonStyleClass: 'p-button-outlined p-button-secondary',
      accept: () => {
        const whId = this.store.selectedWarehouseId();
        void this.router.navigate(['/checkout'], {
          queryParams: whId ? { warehouseId: whId } : undefined,
        });
      },
    });
  }

  getItemPrice(item: CartItem): number {
    return this.store.effectiveItemPrices().get(item.id) ?? item.price;
  }
}
