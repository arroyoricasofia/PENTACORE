import {
  Component,
  computed,
  inject,
  OnInit,
  AfterViewInit,
  ElementRef,
  ViewChild,
} from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Menubar } from 'primeng/menubar';
import {
  ConfirmationService,
  MenuItem,
  MenuItemCommandEvent,
  MessageService,
  PrimeTemplate,
} from 'primeng/api';
import { Dialog } from 'primeng/dialog';
import { Popover, PopoverModule } from 'primeng/popover';
import { AuthService } from '../../../core/services/auth-service';
import { BrandThemeService } from '../../../core/services/brand-theme.service';
import { CustomerChatLauncherService } from '../../../features/customer-chat/services/customer-chat-launcher.service';
import { StoreScrollService } from '../../../core/services/store-scroll.service';

@Component({
  selector: 'app-auth-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Menubar, PrimeTemplate, Dialog, PopoverModule],
  templateUrl: './auth-layout.html',
  styleUrl: './auth-layout.scss',
})
export class AuthLayout implements OnInit, AfterViewInit {
  @ViewChild('scrollContainer') scrollContainer?: ElementRef<HTMLElement>;
  @ViewChild('mobileMenuPopover') mobileMenuPopover?: Popover;

  displayContact = false;
  protected brandThemeService = inject(BrandThemeService);
  protected scrollService = inject(StoreScrollService);

  ngOnInit(): void {
    this.brandThemeService.loadBrandSettings().subscribe({
      error: () => {
        // Fallback gracefully if API is offline
      },
    });
  }
  contactDialogStyle: Record<string, string> = {
    width: '300px',
    top: '60px',
    right: '30px',
    position: 'fixed',
    margin: '0',
  };
  protected auth = inject(AuthService);
  private router = inject(Router);
  private chatLauncher = inject(CustomerChatLauncherService);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

  menuItems = computed<MenuItem[]>(() => {
    const isLoggedIn = this.auth.isLoggedIn();
    if (isLoggedIn) {
      const hasShopping = this.auth.hasShoppingAccess();
      const items: MenuItem[] = [
        { label: 'STORE', routerLink: '/shop', routerLinkActiveOptions: { exact: true } },
        // { label: 'FEEDBACK', routerLink: '/feedback' },
        { label: 'ABOUT US', routerLink: '/about' },
        { label: 'CONTACT US', command: event => this.showContactDialog(event) },
      ];
      if (hasShopping) {
        items.push({ label: 'MY ORDERS', routerLink: '/account/orders' });
        items.push({ label: 'E-WALLET', routerLink: '/account/wallet' });
      }
      items.push({ label: 'LOG OUT', command: () => this.onLogout() });
      return items;
    } else {
      return [
        { label: 'STORE', routerLink: '/shop', routerLinkActiveOptions: { exact: true } },
        { label: 'ABOUT US', routerLink: '/about' },
        { label: 'CONTACT US', command: event => this.showContactDialog(event) },
        { label: 'LOG IN', routerLink: '/auth/login' },
        { label: 'SIGN UP', routerLink: '/auth/register' },
      ];
    }
  });

  isStoreActive(): boolean {
    const url = this.router.url.split('?')[0];
    return url === '/' || url === '/shop' || url.startsWith('/shop/');
  }

  showContactDialog(event?: MenuItemCommandEvent | Event) {
    if (typeof window !== 'undefined') {
      let target: HTMLElement | undefined;
      if (event instanceof Event) {
        target = event.currentTarget as HTMLElement;
      } else if (event && 'originalEvent' in event) {
        target = event.originalEvent?.currentTarget as HTMLElement;
      }

      if (target instanceof HTMLElement) {
        const rect = target.getBoundingClientRect();
        const dialogWidth = 300;
        const dialogHeight = 320;
        const padding = 8;
        const minTop = 72;

        const left = Math.min(
          Math.max(rect.left + rect.width / 2 - dialogWidth / 2, padding),
          window.innerWidth - dialogWidth - padding
        );
        const top = Math.min(
          Math.max(rect.bottom + padding, minTop),
          window.innerHeight - dialogHeight - padding
        );

        this.contactDialogStyle = {
          width: `${dialogWidth}px`,
          left: `${left}px`,
          top: `${top}px`,
          position: 'fixed',
          margin: '0',
        };
      }
    }

    this.displayContact = true;
  }

  onChatWithUsClick(): void {
    this.chatLauncher.requestOpenChat();
    this.displayContact = false;
  }

  onLogout(): void {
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

  ngAfterViewInit(): void {
    if (this.scrollContainer) {
      this.scrollService.registerContainer(this.scrollContainer.nativeElement);
    }
  }

  onContainerScroll(event: Event): void {
    this.scrollService.handleScroll(event);
  }
}
