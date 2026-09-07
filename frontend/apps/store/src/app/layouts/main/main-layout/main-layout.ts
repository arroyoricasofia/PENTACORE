import { Component, inject } from '@angular/core';
import { RouterOutlet, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth-service';
import { RegisteredHeader } from '../components/registered-header/registered-header';
import { CustomerChat } from '../../../features/customer-chat/components/customer-chat/customer-chat';
import { NotificationsStateService } from '../../../features/notifications/services/notifications-state.service';
import { StoreScrollService } from '../../../core/services/store-scroll.service';

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, RouterLink, RegisteredHeader, CustomerChat],
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.scss',
})
export class MainLayout {
  protected auth = inject(AuthService);
  private _notifications = inject(NotificationsStateService);
  private scrollService = inject(StoreScrollService);

  isHeaderVisible = this.scrollService.isHeaderVisible;
  isScrolled = this.scrollService.isScrolled;
}
