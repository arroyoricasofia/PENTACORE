import { Component, inject, ViewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { ProductsStore } from '../../../../features/shop/store/products.store';
import { BadgeModule } from 'primeng/badge';
import { Popover, PopoverModule } from 'primeng/popover';
import { NotificationsStateService } from '../../../../features/notifications/services/notifications-state.service';
import { NotificationsPopup } from '../../../../features/notifications/components/notifications-popup/notifications-popup';
import { CartStore } from '@cart-store';
import { AuthService } from '../../../../core/services/auth-service';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-registered-header',
  imports: [
    RouterLink,
    AutoCompleteModule,
    IconFieldModule,
    InputIconModule,
    InputTextModule,
    BadgeModule,
    PopoverModule,
    NotificationsPopup,
  ],
  templateUrl: './registered-header.html',
  styleUrl: './registered-header.scss',
})
export class RegisteredHeader {
  protected readonly brandThemeService = inject(BrandThemeService);
  protected notifications = inject(NotificationsStateService);
  protected cartStore = inject(CartStore);
  readonly store = inject(ProductsStore);
  protected authService = inject(AuthService);
  private router = inject(Router);

  @ViewChild('notifPopover') notifPopover!: Popover;

  onSearch(event: Event) {
    const query = (event.target as HTMLInputElement).value;
    this.store.setQuery(query);

    // If query is not empty and not on home page, navigate to home
    if (query.trim() && this.router.url !== '/' && this.router.url !== '/shop') {
      this.router.navigate(['/']);
    }
  }

  toggleNotifications(event: Event, target: HTMLElement) {
    this.notifPopover.toggle(event, target);
  }

  onPopoverShow() {
    this.notifications.refresh(() => {
      if (this.notifications.unreadCount() > 0) {
        this.notifications.markAllAsRead();
      }
    });
  }
}
