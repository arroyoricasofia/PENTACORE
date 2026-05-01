import { Component, inject, OnInit } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { SkeletonModule } from 'primeng/skeleton';
import { ConfirmationService, MessageService } from 'primeng/api';
import { CartItem, CartStore } from '@cart-store';

@Component({
  selector: 'app-cart-page',
  standalone: true,
  imports: [CommonModule, FormsModule, ButtonModule, CheckboxModule, SkeletonModule],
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

  ngOnInit(): void {
    this.titleService.setTitle('Cart');
  }

  navigateToPreviousPage() {
    this.location.back();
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

    this.confirmationService.confirm({
      header: 'Proceed to Checkout',
      message: `Continue to checkout with ${selectedCount} selected item${selectedCount === 1 ? '' : 's'}?`,
      icon: 'pi pi-shopping-cart',
      acceptLabel: 'Proceed',
      rejectLabel: 'Review Cart',
      accept: () => {
        void this.router.navigate(['/checkout']);
      },
    });
  }
}

