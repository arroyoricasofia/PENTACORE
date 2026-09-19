import { CommonModule } from '@angular/common';
import { Component, computed, inject, ElementRef, ViewChild, OnInit, Signal } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/services/auth-service';
import { BrandThemeService } from '../../../core/services/brand-theme.service';
import { CouponsApiService } from '../../../features/coupons/services/coupons-api';

interface NavItem {
  label: string;
  route: string;
  icon: string;
  badgeCount?: Signal<number>;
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
export class AccountLayout implements OnInit {
  private authService = inject(AuthService);
  private couponsApi = inject(CouponsApiService);
  protected brandThemeService = inject(BrandThemeService);

  user = this.authService.currentUser;
  fullName = this.authService.fullName;
  availableCouponsCount = this.couponsApi.availableCount;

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
        {
          label: 'Coupons',
          route: '/account/coupons',
          icon: 'pi pi-tag',
          badgeCount: this.availableCouponsCount,
        },
        { label: 'Transactions', route: '/account/transactions', icon: 'pi pi-credit-card' },
      ],
    },
  ]);

  flatNavItems = computed<NavItem[]>(() => this.sections().flatMap(s => s.items));

  @ViewChild('accountNavTrack') accountNavTrack?: ElementRef<HTMLElement>;

  ngOnInit() {
    this.couponsApi.refreshAvailableCount();
  }

  scrollNav(direction: 'left' | 'right') {
    const el = this.accountNavTrack?.nativeElement;
    if (el) {
      const scrollAmount = direction === 'left' ? -180 : 180;
      el.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  }
}
