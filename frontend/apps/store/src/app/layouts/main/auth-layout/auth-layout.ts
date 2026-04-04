import { Component, computed, inject } from '@angular/core';
import {Router, RouterLink, RouterOutlet} from '@angular/router';
import { Menubar } from 'primeng/menubar';
import { MenuItem, PrimeTemplate } from 'primeng/api';
import { Dialog } from 'primeng/dialog';
import {AuthService} from '../../../core/services/auth-service';

@Component({
  selector: 'app-auth-layout',
  imports: [RouterOutlet, Menubar, RouterLink, PrimeTemplate, Dialog],
  templateUrl: './auth-layout.html',
  styleUrl: './auth-layout.scss',
})
export class AuthLayout {
  displayContact = false;
  protected auth = inject(AuthService)
  private router = inject(Router)

  menuItems = computed<MenuItem[]>(() => {
    const isLoggedIn = this.auth.isLoggedIn();
    if (isLoggedIn) {
      return [
        { label: 'STORE', routerLink: '/', routerLinkActiveOptions: { exact: true } },
        { label: 'FEEDBACK', routerLink: '/feedback' },
        { label: 'ABOUT US', routerLink: '/about' },
        { label: 'CONTACT US', command: () => this.showContactDialog() },
        { label: 'MY ORDERS', routerLink: '/account/orders' },
        { label: 'REWARDS', routerLink: '/account/rewards' },
        { label: 'LOG OUT', command: () => this.onLogout() },
      ];
    } else {
      return [
        { label: 'STORE', routerLink: '/', routerLinkActiveOptions: { exact: true } },
        { label: 'ABOUT US', routerLink: '/about' },
        { label: 'CONTACT US', command: () => this.showContactDialog() },
        { label: 'LOG IN', routerLink: '/auth/login' },
        { label: 'SIGN UP', routerLink: '/auth/register' },
      ];
    }
  });

  showContactDialog() {
    this.displayContact = true;
  }

  onLogout() {
    this.auth.logout().subscribe({
      next: () => this.router.navigate(['/']),
      error: () => this.router.navigate(['/'])
    });
  }
}
