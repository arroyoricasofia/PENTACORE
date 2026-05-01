import { Component, inject } from '@angular/core';
import { RouterOutlet, RouterLink } from '@angular/router';
import { GuestHeader } from '../components/guest-header/guest-header';
import { AuthService } from '../../../core/services/auth-service';
import { RegisteredHeader } from '../components/registered-header/registered-header';
import { CustomerChat } from '../../../features/customer-chat/components/customer-chat/customer-chat';
import { NotificationsStateService } from '../../../features/notifications/services/notifications-state.service';

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, RouterLink, GuestHeader, RegisteredHeader, CustomerChat],
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.scss',
})
export class MainLayout {
  protected auth = inject(AuthService);
  private _notifications = inject(NotificationsStateService);
}
