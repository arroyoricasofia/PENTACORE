import { Component, HostListener, inject, signal } from '@angular/core';
import { RouterOutlet, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth-service';
import { RegisteredHeader } from '../components/registered-header/registered-header';
import { CustomerChat } from '../../../features/customer-chat/components/customer-chat/customer-chat';
import { NotificationsStateService } from '../../../features/notifications/services/notifications-state.service';

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, RouterLink, RegisteredHeader, CustomerChat],
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.scss',
})
export class MainLayout {
  protected auth = inject(AuthService);
  private _notifications = inject(NotificationsStateService);

  isHeaderVisible = signal(true);
  isScrolled = signal(false);
  private lastScrollY = 0;

  @HostListener('window:scroll')
  onWindowScroll(): void {
    const currentScrollY = window.scrollY || document.documentElement.scrollTop;

    if (currentScrollY <= 10) {
      this.isHeaderVisible.set(true);
      this.isScrolled.set(false);
      this.lastScrollY = currentScrollY;
      return;
    }

    this.isScrolled.set(true);
    const delta = currentScrollY - this.lastScrollY;

    if (delta > 8) {
      // Scroll down -> hide header
      this.isHeaderVisible.set(false);
    } else if (delta < -8) {
      // Scroll up -> reveal header
      this.isHeaderVisible.set(true);
    }

    this.lastScrollY = currentScrollY;
  }
}
