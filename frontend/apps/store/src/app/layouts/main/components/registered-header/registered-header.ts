import { Component, inject, ViewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { BadgeModule } from 'primeng/badge';
import { Popover, PopoverModule } from 'primeng/popover';
import { NotificationsStateService } from '../../../../features/notifications/services/notifications-state.service';
import { NotificationsPopup } from '../../../../features/notifications/components/notifications-popup/notifications-popup';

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
  protected notifications = inject(NotificationsStateService);

  @ViewChild('notifPopover') notifPopover!: Popover;
}
