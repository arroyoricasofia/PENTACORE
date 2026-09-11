import { CommonModule } from '@angular/common';
import { Component, computed, inject, ElementRef, ViewChild } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/services/auth-service';
import { BrandThemeService } from '../../../core/services/brand-theme.service';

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
  protected brandThemeService = inject(BrandThemeService);

  user = this.authService.currentUser;
  fullName = this.authService.fullName;
  customerCompanyName = computed(() => {
    const name = this.user()?.customerProfile?.companyName?.trim();
    return name && name !== 'N/A' && name !== 'No company name' ? name : '';
  });

  sections = computed<NavSection[]>(() => [
    {
      title: 'Manage My Account',
      items: [
        { label: 'My Profile', route: '/account/user', icon: 'pi pi-user' },
        {
          label: `${this.brandThemeService.companyName()} E-Wallet`,
          route: '/account/wallet',
          icon: 'pi pi-wallet',
        },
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
        { label: 'Transactions', route: '/account/transactions', icon: 'pi pi-credit-card' },
      ],
    },
  ]);

  flatNavItems = computed<NavItem[]>(() => this.sections().flatMap(s => s.items));

  @ViewChild('accountNavTrack') accountNavTrack?: ElementRef<HTMLElement>;

  scrollNav(direction: 'left' | 'right') {
    const el = this.accountNavTrack?.nativeElement;
    if (el) {
      const scrollAmount = direction === 'left' ? -180 : 180;
      el.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  }
}
