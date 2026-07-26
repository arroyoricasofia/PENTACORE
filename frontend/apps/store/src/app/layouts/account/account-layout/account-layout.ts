import { CommonModule } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/services/auth-service';

interface NavItem {
  label: string;
  route: string;
  icon: string;
}

interface NavSection {
  title: string;
  items: NavItem[];
}
@Component({
  selector: 'app-account-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, CommonModule],
  templateUrl: './account-layout.html',
  styleUrl: './account-layout.scss',
})
export class AccountLayout {
  private authService = inject(AuthService);

  user = this.authService.currentUser;
  fullName = this.authService.fullName;
  companyName = computed(() => this.user()?.customerProfile?.companyName || 'No Company Name');

  sections: NavSection[] = [
    {
      title: 'Manage My Account',
      items: [
        { label: 'My Profile', route: '/account/user', icon: 'pi pi-user' },
        { label: 'Payment Options', route: '/account/payment', icon: 'pi pi-credit-card' },
        { label: `${this.companyName()} E-Wallet`, route: '/account/wallet', icon: 'pi pi-wallet' },
      ],
    },
    {
      title: 'My Orders',
      items: [
        { label: 'Order History', route: '/account/orders', icon: 'pi pi-receipt' },
        {
          label: 'Return Requests',
          route: '/account/returns',
          icon: 'pi pi-arrow-right-arrow-left',
        },
        { label: 'Coupons', route: '/account/coupons', icon: 'pi pi-tag' },
        // { label: 'Rewards', route: '/account/rewards', icon: 'pi pi-star' },
      ],
    },
  ];
}
