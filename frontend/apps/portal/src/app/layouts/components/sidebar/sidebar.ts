import { Component, EventEmitter, inject, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import {AuthService} from '../../../core/services/auth-service';

interface MenuItem {
  icon: string;
  label: string;
  routerLink?: string | unknown[];
  exact?: boolean;
  queryParams?: Record<string, string>;
  children?: MenuItem[];
  isOpen?: boolean;
  isActive?: boolean;
}

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss',
})
export class Sidebar {
  @Input() isSidebarCollapsed = false;
  @Output() sidebarToggle = new EventEmitter<void>();
  isCollapsed = false;
  private auth = inject(AuthService);

  private router = inject(Router);
  menuItems: MenuItem[] = [
    {
      label: 'Dashboard',
      icon: 'pi pi-fw pi-home',
      routerLink: '/dashboard',
    },
    {
      label: 'Inventory',
      icon: 'pi pi-fw pi-sitemap',
      children: [
        {
          label: 'Inventory',
          icon: 'pi pi-fw pi-warehouse',
          routerLink: '/inventory',
        },
        {
          label: 'Release Forms',
          icon: 'pi pi-fw pi-clipboard',
          routerLink: '/releasing',
        },
        {
          label: 'Products',
          icon: 'pi pi-fw pi-box',
          routerLink: '/product',
        },
        {
          label: 'Categories',
          icon: 'pi pi-fw pi-tag',
          routerLink: '/category',
        },
        {
          label: 'Receiving',
          icon: 'pi pi-fw pi-truck',
          routerLink: '/receiving',
        },
        {
          label: 'Purchasing',
          icon: 'pi pi-fw pi-objects-column',
          routerLink: '/purchase-orders',
        },
        {
          label: 'Adjustments',
          icon: 'pi pi-fw pi-arrows-alt',
          routerLink: '/adjustments',
        },
        {
          label: 'Warehouses',
          icon: 'pi pi-fw pi-warehouse',
          routerLink: '/warehouses',
        },
        {
          label: 'Sales',
          icon: 'pi pi-fw pi-chart-line',
          routerLink: '/sales',
        },
      ],
    },
    {
      label: 'Store',
      icon: 'pi pi-fw pi-shopping-cart',
      children: [
        {
          label: 'Customer Request',
          icon: 'pi pi-fw pi-comments',
          routerLink: '/requests',
        },
        {
          label: 'Promotions',
          icon: 'pi pi-fw pi-gift',
          routerLink: '/promotions',
        },
        {
          label: 'Orders',
          icon: 'pi pi-fw pi-shopping-bag',
          routerLink: '/orders',
          exact: true,
        },
        {
          label: 'Payment Approvals',
          icon: 'pi pi-fw pi-verified',
          routerLink: '/payment-approvals',
        },
        {
          label: 'Customers',
          icon: 'pi pi-fw pi-users',
          routerLink: '/customers',
        },
      ],
    },
    {
      label: 'Communication',
      icon: 'pi pi-fw pi-comment',
      children: [
        // {
        //   label: 'Calls',
        //   icon: 'pi pi-fw pi-phone',
        //   routerLink: '/calls',
        // },
        {
          label: 'Chat',
          icon: 'pi pi-fw pi-comments',
          routerLink: '/chat',
        },
        {
          label: 'Create Quotation',
          icon: 'pi pi-fw pi-plus-circle',
          routerLink: '/orders/create',
          queryParams: { openSearch: 'true' }
        },
      ],
    },
    {
      label: 'Administration',
      icon: 'pi pi-fw pi-user',
      children: [
        {
          label: 'Accounts Management',
          icon: 'pi pi-fw pi-user',
          routerLink: '/accounts',
        },
        /* {
          label: 'Content Management',
          icon: 'pi pi-fw pi-file-edit',
          routerLink: '/content-management',
        }, */
      ],
    },
  ];

  activeItem: MenuItem | null = null;

  toggleSidebar() {
    this.sidebarToggle.emit();
  }

  toggleMenuItem(item: MenuItem) {
    if (!this.isSidebarCollapsed && item.children) {
      this.menuItems.forEach(menuItem => {
        menuItem.isActive = menuItem === item;
      });

      item.isOpen = !item.isOpen;
    }
  }

  onLogout() {
    this.auth.logout().subscribe({
      next: () => this.router.navigate(['/auth/login']),
      error: () => this.router.navigate(['/auth/login']),
    })
  }
}
