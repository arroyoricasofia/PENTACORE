import {
  Component,
  inject,
  ViewChild,
  ChangeDetectionStrategy,
} from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { Popover, PopoverModule } from 'primeng/popover';
import { AuthService } from '../../../../core/services/auth-service';
import { CustomerChatLauncherService } from '../../../../features/customer-chat/services/customer-chat-launcher.service';
import { ConfirmationService, MessageService } from 'primeng/api';
import { CartStore } from '@cart-store';

@Component({
  selector: 'app-mobile-bottom-nav',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, PopoverModule],
  templateUrl: './mobile-bottom-nav.html',
  styleUrl: './mobile-bottom-nav.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MobileBottomNav {
  @ViewChild('accountPopover') accountPopover!: Popover;

  protected auth = inject(AuthService);
  protected cartStore = inject(CartStore);

  private router = inject(Router);
  private chatLauncher = inject(CustomerChatLauncherService);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

  toggleAccountPopover(event: Event, target: HTMLElement) {
    this.accountPopover.toggle(event, target);
  }

  onChatWithUsClick(): void {
    this.chatLauncher.requestOpenChat();
    this.accountPopover.hide();
  }

  navigateToAccount() {
    this.accountPopover.hide();
    if (this.auth.isLoggedIn() && this.auth.hasShoppingAccess()) {
      void this.router.navigate(['/account/user']);
    } else {
      void this.router.navigate(['/auth/register']);
    }
  }

  navigateToWallet() {
    this.accountPopover.hide();
    void this.router.navigate(['/account/wallet']);
  }

  navigateToAbout() {
    this.accountPopover.hide();
    void this.router.navigate(['/about']);
  }

  onLogout(): void {
    this.accountPopover.hide();
    this.confirmationService.confirm({
      header: 'Log Out',
      message: 'Are you sure you want to log out of your account?',
      icon: 'pi pi-sign-out',
      acceptLabel: 'Log Out',
      rejectLabel: 'Stay Signed In',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.auth.logout().subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Logged Out',
              detail: 'You have been logged out successfully.',
            });
            void this.router.navigate(['/']);
          },
          error: err => {
            this.messageService.add({
              severity: 'warn',
              summary: 'Logged Out with Warning',
              detail:
                err.error?.message ||
                'You were signed out locally, but the server could not confirm the logout request.',
            });
            void this.router.navigate(['/']);
          },
        });
      },
    });
  }
}
